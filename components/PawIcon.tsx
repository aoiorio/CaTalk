import { PawPrint } from "lucide-react";

type Props = { className?: string };

/** Paw motif (Lucide). Used on buttons and loaders to quietly add a bit of cat. */
export default function PawIcon({ className }: Props) {
  return <PawPrint className={className} aria-hidden="true" strokeWidth={2.2} />;
}
