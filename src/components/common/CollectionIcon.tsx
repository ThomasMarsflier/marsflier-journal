import {
  Aperture,
  Code2,
  Disc3,
  GraduationCap,
  PenLine,
  Quote,
  Scale,
  Star,
  Terminal,
  type LucideIcon,
} from "lucide-react";
import type { ContentCollection } from "@/lib/types";

export const COLLECTION_ICONS: Record<ContentCollection, LucideIcon> = {
  essay: PenLine,
  thought: Quote,
  photo: Aperture,
  media: Disc3,
  figures: Star,
  politics: Scale,
  prompts: Terminal,
  tech: Code2,
  study: GraduationCap,
};

export function CollectionIcon({
  collection,
  className = "size-4",
  strokeWidth = 1.6,
}: {
  collection: ContentCollection;
  className?: string;
  strokeWidth?: number;
}) {
  const Icon = COLLECTION_ICONS[collection] ?? PenLine;
  return <Icon className={className} strokeWidth={strokeWidth} />;
}
