import { AgentOrb, type BotCharacter } from "@/components/agent/AgentOrb";
import type { AgentColor } from "@/lib/agentsky/client";

/** Decorative characters, never user-owned agent data: the 3 chosen
 * characters alongside the existing classic shape. The main Ceyo
 * character is RED here (never mono/black — invisible on the black
 * registration screen, Hamza Dec 17). */
const SATELLITES: { color: AgentColor; character: BotCharacter }[] = [
  { color: "ember", character: "ceyo" },
  { color: "rose", character: "lavender" },
  { color: "aurora", character: "aurora" },
  { color: "mint", character: "classic" },
  { color: "ember", character: "ceyo" },
  { color: "rose", character: "lavender" },
  { color: "ocean", character: "aurora" },
  { color: "sun", character: "classic" },
];
export default function AuthAgentOrbit() {
  return <div className="auth-agent-orbit" aria-hidden="true">
    {SATELLITES.map(({ color, character }, index) =>
      <div key={`${character}-${index}`} className={`auth-agent-satellite auth-agent-satellite-${index}`}>
        <AgentOrb color={color} character={character} size={68} state="idle" />
      </div>
    )}
  </div>;
}
