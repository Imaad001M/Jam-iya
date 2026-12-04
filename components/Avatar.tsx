// A nickname's icon: every nickname is something from Oman, drawn with the
// matching Lucide icon. Colour follows the seat: waiting, paid, just paid, you.
import { createElement } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bird,
  Castle,
  CloudDrizzle,
  Coffee,
  Droplets,
  Fish,
  Flame,
  FlaskRound,
  Flower,
  Gem,
  Moon,
  Mountain,
  Sailboat,
  Shell,
  Sun,
  Sword,
  Tent,
  TreeDeciduous,
  TreePalm,
  Turtle,
  UserRound,
} from "lucide-react";
import type { Alias } from "@/lib/matching";
import type { SeatState } from "@/components/Ring";

export const ALIAS_ICONS: Record<Alias, LucideIcon> = {
  Frankincense: TreeDeciduous, // the Boswellia tree of Dhofar
  Bakhoor: Flame, // incense on the burner
  Oud: FlaskRound, // oud oil
  "Date Palm": TreePalm,
  Dhow: Sailboat,
  Khanjar: Sword,
  Falcon: Bird,
  Kahwa: Coffee,
  Falaj: Droplets, // the old water channels
  Khareef: CloudDrizzle, // Salalah's monsoon
  "Jebel Akhdar": Mountain,
  "Damask Rose": Flower, // the roses of Jebel Akhdar
  "Sea Turtle": Turtle, // Ras al Jinz
  "Nizwa Fort": Castle,
  Pearl: Gem,
  Crescent: Moon,
  Kingfish: Fish, // kanad
  "Wahiba Sands": Sun,
  "Desert Camp": Tent,
  Seashell: Shell,
};

export function aliasIcon(alias: string | undefined): LucideIcon {
  return (alias && ALIAS_ICONS[alias as Alias]) || UserRound;
}

type AvatarProps = { alias?: string; state: SeatState; you?: boolean; size?: number };

export function Avatar({ alias, state, you, size = 32 }: AvatarProps) {
  return (
    <span className="avatar" data-state={state} data-you={you || undefined} style={{ width: size, height: size }} aria-hidden="true">
      {state === "empty" ? null : createElement(aliasIcon(alias), { size: Math.round(size * 0.55), strokeWidth: 1.75 })}
    </span>
  );
}
