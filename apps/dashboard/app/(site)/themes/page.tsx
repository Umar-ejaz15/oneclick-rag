import { ThemeGallery } from "@/components/theme-gallery";

export const metadata = { title: "Themes" };

export default function Themes() {
  return (
    <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8 lg:py-16">
      <h1 className="font-display text-[40px] leading-[1.03] sm:text-[56px]">Seven themes, all live</h1>
      <p className="mt-4 max-w-[54ch] text-[18px] text-muted-foreground">
        Each one below is the real component answering from this site&apos;s docs. Pick one with a single prop, then change any token, add classes, or replace whole parts.
      </p>
      <ThemeGallery />
    </div>
  );
}
