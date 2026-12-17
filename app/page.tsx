import HomeActions from "@/components/HomeActions";
import PawIcon from "@/components/PawIcon";

export default function Home() {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-between px-6 pb-10 pt-14">
      {/* Soft background blur */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-gradient-to-b from-milk to-transparent"
      />

      <header className="text-center">
        <p className="text-sm tracking-[0.3em] text-cocoa-soft">CaTalk</p>
        <h1 className="mt-3 text-[1.7rem] font-bold leading-snug">
          Your cat&rsquo;s voice,
          <br />
          in human words.
        </h1>
      </header>

      <section className="my-10 flex flex-col items-center gap-6">
        <div className="animate-breathe relative grid size-48 place-items-center rounded-full bg-milk">
          <PawIcon className="size-24 text-salmon" />
          <span className="absolute -right-2 top-6 rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-sm shadow-sm">
            Mew?
          </span>
        </div>
        <p className="max-w-[18rem] text-center text-sm leading-relaxed text-cocoa-soft">
          Snap a photo and a character inspired by your cat is born.
          <br />
          Play a meow and they chat back, or tell them something and hear it in cat.
        </p>
      </section>

      <HomeActions />
    </main>
  );
}
