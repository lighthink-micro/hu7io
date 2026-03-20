import { MarketplaceStatus } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../config/database';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '../../common/errors/AppError';
import { paginate, paginateMeta } from '../../common/utils/helpers';

export const createListingSchema = z.object({
  userCardId: z.string().uuid(),
  priceDiamonds: z.number().int().min(10).max(1_000_000),
});
export type CreateListingInput = z.infer<typeof createListingSchema>;

export async function getListings(query: Record<string, string>) {
  const { skip, limit, page } = paginate(query);
  const where = { status: MarketplaceStatus.ACTIVE };

  const [listings, total] = await Promise.all([
    prisma.marketplaceListing.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        userCard: { include: { card: true } },
        seller: { select: { id: true, username: true } },
      },
    }),
    prisma.marketplaceListing.count({ where }),
  ]);

  return { listings, meta: paginateMeta(total, page, limit) };
}

export async function createListing(sellerId: string, input: CreateListingInput) {
  // Verify ownership
  const userCard = await prisma.userCard.findUnique({
    where: { id: input.userCardId, userId: sellerId },
  });
  if (!userCard) throw new ForbiddenError('Card not found in your collection');

  // Check not already listed
  const existingListing = await prisma.marketplaceListing.findFirst({
    where: { userCardId: input.userCardId, status: MarketplaceStatus.ACTIVE },
  });
  if (existingListing) throw new ConflictError('Card is already listed on the marketplace');

  return prisma.marketplaceListing.create({
    data: {
      sellerId,
      userCardId: input.userCardId,
      priceDiamonds: input.priceDiamonds,
    },
    include: { userCard: { include: { card: true } } },
  });
}

export async function buyListing(buyerId: string, listingId: string) {
  const listing = await prisma.marketplaceListing.findUnique({
    where: { id: listingId },
    include: { userCard: { include: { card: true } }, seller: true },
  });

  if (!listing) throw new NotFoundError('Listing');
  if (listing.status !== MarketplaceStatus.ACTIVE) throw new BadRequestError('Listing is no longer available');
  if (listing.sellerId === buyerId) throw new ForbiddenError('Cannot buy your own listing');

  const buyer = await prisma.user.findUniqueOrThrow({
    where: { id: buyerId },
    select: { diamondsBalance: true },
  });

  if (buyer.diamondsBalance < listing.priceDiamonds) {
    throw new BadRequestError(
      `Insufficient diamonds. Need ${listing.priceDiamonds} 💎, you have ${buyer.diamondsBalance} 💎`
    );
  }

  return prisma.$transaction(async (tx) => {
    // Deduct buyer diamonds
    await tx.user.update({
      where: { id: buyerId },
      data: { diamondsBalance: { decrement: listing.priceDiamonds } },
    });

    // Credit seller (95% after 5% marketplace fee)
    const sellerAmount = Math.floor(listing.priceDiamonds * 0.95);
    await tx.user.update({
      where: { id: listing.sellerId },
      data: { diamondsBalance: { increment: sellerAmount } },
    });

    // Transfer card ownership
    await tx.userCard.update({
      where: { id: listing.userCardId },
      data: { userId: buyerId, sourceType: 'MARKETPLACE' },
    });

    // Close listing
    await tx.marketplaceListing.update({
      where: { id: listingId },
      data: { status: MarketplaceStatus.SOLD },
    });

    // Record transaction
    const transaction = await tx.marketplaceTransaction.create({
      data: {
        listingId,
        buyerId,
        sellerId: listing.sellerId,
        amount: listing.priceDiamonds,
      },
    });

    return {
      transactionId: transaction.id,
      cardId: listing.userCardId,
      cardName: listing.userCard.card.playerName,
      pricePaid: listing.priceDiamonds,
      sellerReceived: sellerAmount,
    };
  });
}

export async function cancelListing(sellerId: string, listingId: string) {
  const listing = await prisma.marketplaceListing.findUnique({ where: { id: listingId } });
  if (!listing) throw new NotFoundError('Listing');
  if (listing.sellerId !== sellerId) throw new ForbiddenError('Not your listing');
  if (listing.status !== MarketplaceStatus.ACTIVE) throw new BadRequestError('Listing is not active');

  return prisma.marketplaceListing.update({
    where: { id: listingId },
    data: { status: MarketplaceStatus.CANCELLED },
  });
}
