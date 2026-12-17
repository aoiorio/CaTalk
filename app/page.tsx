import Link from "next/link";
import PawIcon from "@/components/PawIcon";

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-between px-6 pb-10 pt-14">
      {/* やわらかい背景のぼかし */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-milk to-transparent"
      />

      <header className="text-center">
        <p className="text-sm tracking-[0.3em] text-cocoa-soft">CaTalk</p>
        <h1 className="mt-3 text-[1.7rem] font-bold leading-snug">
          うちの子の声が、
          <br />
          ひとの言葉になる。
        </h1>
      </header>

      <section className="my-10 flex flex-col items-center gap-6">
        <div className="animate-breathe relative grid size-48 place-items-center rounded-full bg-milk">
          <PawIcon className="size-24 text-salmon" />
          <span className="absolute -right-2 top-6 rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-sm shadow-sm">
            にゃ〜?
          </span>
        </div>
        <p className="max-w-[18rem] text-center text-sm leading-relaxed text-cocoa-soft">
          写真を撮ると、その子をイメージしたキャラクターが誕生。
          <br />
          鳴き声を聞かせると、おしゃべりを始めます。
        </p>
      </section>

      <div className="flex w-full flex-col items-center gap-3">
        <Link
          href="/meet"
          className="flex w-full items-center justify-center gap-2 rounded-full bg-salmon-deep px-6 py-4 text-lg font-bold text-white shadow-[0_8px_20px_-8px_rgba(232,128,106,0.8)] transition active:scale-[0.98]"
        >
          <PawIcon className="size-5" />
          うちの子に会う
        </Link>
        <p className="text-xs text-cocoa-soft">
          ※ 猫語の翻訳はエンタメです。楽しんでね。
        </p>
      </div>
    </main>
  );
}
