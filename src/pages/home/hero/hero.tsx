import { ButtonLink } from "@/components/ui/button-link";
import { SocialLink } from "@/components/ui/social-link";
import { profile } from "@/data/portfolio";

const TEXT_LINK =
  "inline-flex min-h-11 items-center rounded-lg font-medium underline decoration-muted decoration-2 underline-offset-4 hover:decoration-fg";

/** Jumlah huruf di baris terpanjang kalau nama dibagi paling banyak 3 baris. */
function longestLine(name: string) {
  const words = name.trim().split(/\s+/);
  let limit = Math.max(1, ...words.map((word) => word.length));
  const countLines = () => {
    let lines = 1;
    let used = 0;
    for (const { length } of words) {
      if (used > 0 && used + 1 + length > limit) {
        lines += 1;
        used = length;
      } else {
        used += (used > 0 ? 1 : 0) + length;
      }
    }
    return lines;
  };
  while (countLines() > 3) limit += 1;
  return limit;
}

/** Persen lebar kolom: nama pendek tampil besar, nama panjang mengecil supaya tetap muat. */
const nameSize = Math.min(14.5, 155 / longestLine(profile.name));

export function Hero() {
  return (
    // Di HP, 45% bagian bawah layar dikosongkan untuk objek 3D. Di layar lebar, teks diturunkan supaya sejajar dengan tengah Arka.
    <section
      id="hero"
      aria-labelledby="hero-title"
      className="flex min-h-svh items-center pt-20 pb-[45svh] md:pt-40 md:pb-4"
    >
      <div className="page-frame">
        <div className="@container md:w-[48%]">
          {/* Ukuran ikut lebar kolom supaya tetap satu baris. Latarnya menutup garis rasi yang lewat di belakangnya. */}
          <p className="w-fit rounded-md bg-bg font-mono text-[min(4.4cqi,1.125rem)] text-accent md:bg-transparent">
            {profile.intro}
          </p>
          <h1
            id="hero-title"
            className="mt-3 leading-[1.04] font-bold tracking-tight wrap-break-word text-balance md:mt-4"
            style={{ fontSize: `min(${nameSize.toFixed(2)}cqi, 6rem)` }}
          >
            {profile.name}
          </h1>
          <p className="mt-4 max-w-[36ch] text-lg text-balance text-muted md:mt-6 md:text-xl">
            {profile.headline}
          </p>
          {/* Dua kelompok: satu baris kalau muat, dua baris rapi kalau kolomnya sempit. */}
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 md:mt-10">
            <div className="flex flex-wrap gap-2 @sm:gap-3">
              <ButtonLink
                href="#contact"
                variant="primary"
                className="inline-flex min-h-12 px-3.5 @sm:px-5"
              >
                Discuss a project
              </ButtonLink>
              {profile.cvUrl && (
                <ButtonLink
                  href={profile.cvUrl}
                  variant="outline"
                  external
                  className="inline-flex min-h-12 px-3.5 @sm:px-5"
                >
                  Download CV<span className="sr-only">, PDF</span>
                </ButtonLink>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3">
              <a href="#projects" className={TEXT_LINK}>
                View projects
              </a>
              <ul className="flex flex-wrap">
                {profile.links.map((link) => (
                  <li key={link.label}>
                    <SocialLink {...link} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
