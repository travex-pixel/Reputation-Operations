import Image, { type StaticImageData } from "next/image";
import page1 from "../../public/sample/page-1.png";
import page1Top from "../../public/sample/page-1-top.png";
import page2 from "../../public/sample/page-2.png";
import page3 from "../../public/sample/page-3.png";
import page4 from "../../public/sample/page-4.png";
import page5 from "../../public/sample/page-5.png";

/**
 * Pages of the sample report, shown as sheets of paper. Each image is a rendered page of the PDF itself.
 * They are imported, not referenced by path, so a rebuilt sample gets a new address and no stale copy is served.
 */
const pages: Record<1 | 2 | 3 | 4 | 5 | "1-top", StaticImageData> = { 1: page1, "1-top": page1Top, 2: page2, 3: page3, 4: page4, 5: page5 };

export function SamplePage({
  page,
  alt,
  priority = false,
  sizes,
  className = "",
}: {
  /** "1-top" is the top of page one cropped to its text, for narrow screens. */
  page: 1 | 2 | 3 | 4 | 5 | "1-top";
  alt: string;
  priority?: boolean;
  sizes: string;
  className?: string;
}) {
  return <Image src={pages[page]} alt={alt} priority={priority} sizes={sizes} className={`h-auto w-full rounded-[3px] border border-line bg-white shadow-lift ${className}`} />;
}
