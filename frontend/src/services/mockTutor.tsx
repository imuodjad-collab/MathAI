
export type TutorMode = "explain" | "check" | "hint";

export interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  context?: string;
}

export function askTutor(
  mode: TutorMode,
  equation: string
): string {
  const label = equation || "the selected work";

  if (mode === "explain") {
    return `Let's examine ${label}. First, identify what kind of mathematical expression this is. Then we can work through its steps together.`;
  }

  if (mode === "check") {
    return `Demo mode: I received ${label}. Mathematical verification is not connected yet, so I can't confirm whether the calculation is correct.`;
  }

  return `Here's a hint for ${label}: identify the mathematical operation and consider which rule could help you make the next step.`;
}
