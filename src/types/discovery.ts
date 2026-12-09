import type { ArchiveMovie } from "@/lib/archive-movies";
import type { FigureCard } from "@/lib/figure-cards";
import type { Tier } from "@/lib/scene-model";

export const WATCHED_MOVIES_PER_PAGE = 15;

export type DiscoveryHero = {
  cards: FigureCard[];
  ratedCount: number;
  monthlyCount: number;
  monthPosters: { id: string; poster: string }[];
};

export type DiscoveryFeatures = {
  days: { date: string; day: number; poster: string | null }[];
  favourites: { id: string; poster: string; tier: Tier }[];
};

export type DiscoveryOverview = {
  revision: number;
  watchedRatings: [movieId: string, rating: number | null][];
  watchlistIds: string[];
  reviewCount: number;
  hero: DiscoveryHero;
  features: DiscoveryFeatures;
  firstWatchedMovies: ArchiveMovie[];
};
