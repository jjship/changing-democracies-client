import NarrativesLayout from "@/components/narratives/NarrativesLayout";
import { narrativesApi } from "@/utils/cdApi";
import { NarrationPath, VideoDbEntry } from "@/types/videosAndFilms";
import { cache } from "react";
import { Suspense } from "react";
import { getVideo } from "@/utils/bunny-stream";
import { serializeVideoSource } from "@/components/scrollDocumentary/videoSource";
import { VideoSource } from "@/types/scrollDocumentary";
import { locales, CDLanguages } from "@/utils/i18n/languages";
import { getDictionary } from "../dictionaries";
import { TranslationProvider } from "../context/TranslationContext";
import { LangParam } from "@/types/langParam";

export const revalidate = 86400;

// Each page only renders its own language, falling back to EN.
function forLanguage<T extends { languageCode: string }>(
  items: T[],
  languageCode: string,
): T[] {
  return items.filter(
    (item) => item.languageCode === languageCode || item.languageCode === "EN",
  );
}

// Optimize cache time for better performance
const getNarrativesWithCaptions = cache(
  async ({
    lang,
  }: {
    lang: string;
  }): Promise<{
    narratives: NarrationPath[];
    availableLanguageLabels: string[];
  }> => {
    const narratives = await narrativesApi.getNarratives();

    const videoIds = new Set(
      narratives.flatMap((narrative) =>
        narrative.fragments.map((fragment) => fragment.guid),
      ),
    );

    const videosResult = await Promise.all(
      [...videoIds].map((videoId) => getVideo(videoId)),
    );

    const videosData = videosResult
      .filter((res) => res.success)
      .flatMap((res) => res.data);

    const videoSources = videosData.reduce(
      (prev, video: VideoDbEntry) =>
        prev.set(video.guid, serializeVideoSource(video)),
      new Map<string, VideoSource>(),
    );

    const code = lang.toUpperCase();
    const narrativesWithCaptions = narratives.map((narrative) => ({
      ...narrative,
      titles: forLanguage(narrative.titles, code),
      descriptions: forLanguage(narrative.descriptions, code),
      fragments: narrative.fragments.map((fragment) => {
        const trimmed = {
          ...fragment,
          bios: forLanguage(fragment.bios, code),
          country: {
            ...fragment.country,
            names: forLanguage(fragment.country.names, code),
          },
          otherPaths: fragment.otherPaths.map((other) => ({
            ...other,
            titles: forLanguage(other.titles, code),
          })),
        };
        const video = videoSources.get(fragment.guid);
        return video ? { ...trimmed, ...video } : trimmed;
      }),
    }));

    const availableLanguageLabels = locales.map((loc) => loc.toUpperCase());
    return {
      narratives: narrativesWithCaptions,
      availableLanguageLabels,
    };
  },
);

// Loading component
function NarrativesLoading() {
  return (
    <main>
      <div className="flex h-screen w-full items-center justify-center bg-black text-white">
        <div className="flex flex-col items-center">
          <div className="mb-4 h-16 w-16 animate-spin rounded-full border-4 border-yellow_secondary border-t-transparent"></div>
          <p>Loading narratives...</p>
        </div>
      </div>
    </main>
  );
}

// Narratives content component
async function NarrativesContent({ lang }: { lang: string }) {
  const dictionary = await getDictionary(lang.toLowerCase() as CDLanguages);

  try {
    const { narratives, availableLanguageLabels } =
      await getNarrativesWithCaptions({ lang });

    return (
      <TranslationProvider dictionary={dictionary}>
        <main>
          <NarrativesLayout
            narrationPaths={narratives}
            availableLanguageLabels={availableLanguageLabels}
          />
        </main>
      </TranslationProvider>
    );
  } catch (error) {
    console.error("Error loading narratives:", error);
    // Return empty state to prevent 5xx errors
    return (
      <TranslationProvider dictionary={dictionary}>
        <main>
          <NarrativesLayout narrationPaths={[]} availableLanguageLabels={[]} />
        </main>
      </TranslationProvider>
    );
  }
}

export default async function NarrativesPage(props: LangParam) {
  const { lang } = await props.params;

  return (
    <Suspense fallback={<NarrativesLoading />}>
      <NarrativesContent lang={lang} />
    </Suspense>
  );
}
