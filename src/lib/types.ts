export interface NewsItemDTO {
  id: number;
  title: string;
  description: string | null;
  url: string;
  imageUrl: string | null;
  source: string;
  sourceId: string;
  category: string;
  language: string;
  country?: string | null;
  publishedAt: string;
  fetchedAt: string;
}

export interface NavTarget {
  tab: "dashboard" | "news" | "calendar" | "converter" | "bookmarks" | "sources";
  newsFilter?: { category?: string; q?: string };
  calDate?: string;
}
