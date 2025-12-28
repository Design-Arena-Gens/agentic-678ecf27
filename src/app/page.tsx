"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import styles from "./page.module.css";

type AgentStage = "waiting" | "collecting" | "completed";

type Message = {
  role: "assistant" | "user";
  content: string;
};

type AnswerKey = "dish" | "dietary" | "ingredients" | "experience" | "constraints";

type Question = {
  key: AnswerKey;
  prompt: string;
};

const initialMessage: Message = {
  role: "assistant",
  content:
    "Hi, I'm your cooking researcher. When you're ready to dive in, say \"hello lets start\" and I'll begin tailoring the plan.",
};

const questionFlow: Question[] = [
  {
    key: "dish",
    prompt: "What dish or type of cuisine would you like to cook?",
  },
  {
    key: "dietary",
    prompt: "Do you have any dietary preferences or restrictions I should plan around?",
  },
  {
    key: "ingredients",
    prompt: "What key ingredients do you already have or definitely want to include?",
  },
  {
    key: "experience",
    prompt: "How comfortable or experienced are you with this kind of dish?",
  },
  {
    key: "constraints",
    prompt: "Any time limits, equipment constraints, or special goals for this session?",
  },
];

type Answers = Record<AnswerKey, string>;

const emptyAnswers: Answers = {
  dish: "",
  dietary: "",
  ingredients: "",
  experience: "",
  constraints: "",
};

const getAcknowledgement = (key: AnswerKey, value: string): string => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Thanks for letting me know.";
  }

  switch (key) {
    case "dish":
      return `${trimmed} sounds delicious.`;
    case "dietary":
      return `Noted on the dietary focus: ${trimmed}.`;
    case "ingredients":
      return `Great, we can lean on ${trimmed} as core ingredients.`;
    case "experience":
      return `I'll tune the guidance to suit that experience level (${trimmed}).`;
    case "constraints":
      return `Got the constraints: ${trimmed}.`;
    default:
      return "Thanks for sharing that.";
  }
};

const toTitleCase = (value: string): string => {
  return value
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((chunk) => chunk.charAt(0).toUpperCase() + chunk.slice(1))
    .join(" ");
};

const sanitize = (value: string): string => value.trim();

const fallback = (value: string, placeholder: string): string => {
  const trimmed = sanitize(value);
  return trimmed ? trimmed : placeholder;
};

const buildSearchQueries = (answers: Answers): string[] => {
  const dish = fallback(answers.dish, "versatile weekday dinner");
  const dietary = fallback(answers.dietary, "everyday cooking");
  const experience = fallback(answers.experience, "beginner friendly");
  const ingredientCue = fallback(
    answers.ingredients,
    "core pantry ingredients",
  );

  return [
    `${dish} recipe ${dietary} step by step`,
    `${dish} technique tips for ${experience}`,
    `${dish} shopping list focusing on ${ingredientCue}`,
  ];
};

const generateResearchSummary = (answers: Answers): string => {
  const dish = fallback(answers.dish, "your chosen dish");
  const dietary = fallback(answers.dietary, "no specific dietary restrictions");
  const ingredients = fallback(
    answers.ingredients,
    "a flexible ingredient list (I'll surface core staples and smart add-ons)",
  );
  const experience = fallback(
    answers.experience,
    "a steady pace (I'll keep the steps approachable while highlighting key technique cues)",
  );
  const constraints = fallback(
    answers.constraints,
    "no major constraints (we can keep things efficient while still exploring pro tips)",
  );

  const title = `Research blueprint for ${toTitleCase(dish)}`;
  const focus = `Focus areas:\n- Dietary: ${dietary}\n- Pantry priorities: ${ingredients}\n- Skill calibration: ${experience}\n- Constraints: ${constraints}`;

  const investigation = [
    `1) Lock down trustworthy recipes:\n   - Compare two well-reviewed sources (Serious Eats, NYT Cooking, Smitten Kitchen) that align with "${dietary}".\n   - Note ingredient ratios and any chef notes about texture, timing, and pitfalls.`,
    `2) Technique deep-dive:\n   - Watch or read expert breakdowns for the trickiest step in ${dish} (knife work, sauce reduction, heat control, etc.).\n   - Capture timing cues, visual markers, and temperature targets that match your experience level (${experience}).`,
    `3) Ingredient strategy:\n   - Audit what you already have (${ingredients}) and list the 3-4 specialty items worth sourcing fresh.\n   - Identify smart substitutions in case a market item is missing, keeping ${dietary} in mind.`,
    `4) Session plan & constraints:\n   - Create a timeline that respects "${constraints}".\n   - Batch prep steps and label what can be done ahead vs. last minute.`,
  ].join("\n\n");

  const queries = buildSearchQueries(answers)
    .map((query) => `- ${query}`)
    .join("\n");

  const closing =
    'Next steps: Capture findings in a shared doc, bookmark standout resources, and gather any missing ingredients. When you want to explore another dish, just say "hello lets start".';

  return [title, focus, investigation, `Suggested search prompts:\n${queries}`, closing].join("\n\n");
};

const createFollowUp = (message: string, answers: Answers): string => {
  const lower = message.toLowerCase();
  const dish = fallback(answers.dish, "the dish");
  const dietary = fallback(answers.dietary, "your dietary preferences");
  const ingredients = fallback(answers.ingredients, "your pantry staples");

  if (lower.includes("ingredient") || lower.includes("shopping")) {
    return [
      `For ingredient planning on ${dish}:`,
      `- Start with a quick pantry check so you honor ${ingredients}.`,
      "- Build a two-column list: must-have core items and flavor boosters.",
      `- Prioritize freshness for herbs, produce, and proteins that align with ${dietary}.`,
      "- Add a fallback substitution for anything seasonal or hard to find.",
    ].join("\n");
  }

  if (lower.includes("time") || lower.includes("schedule") || lower.includes("timeline")) {
    return [
      `Let's structure time for ${dish}:`,
      "- Label prep, cook, and finishing blocks with realistic durations.",
      "- Stack hands-off steps (marinating, simmering) with light prep to stay efficient.",
      "- Reserve a final window for plating and tasting so you can adjust seasoning calmly.",
      "- Keep a buffer for surprises; even pros add a 10-minute slack.",
    ].join("\n");
  }

  if (lower.includes("technique") || lower.includes("skill") || lower.includes("experience")) {
    return [
      `Sharpening technique for ${dish}:`,
      "- Identify the single riskiest step (searing, emulsifying, proofing).",
      "- Watch a trusted video tutorial and note cues for success and recovery strategies.",
      "- Practice that move once in isolation (e.g., sauce reduction) before the full run.",
      "- Capture tactile, visual, and aromatic signals that confirm you're on track.",
    ].join("\n");
  }

  return [
    `I'm ready to keep supporting your ${dish} research.`,
    'Ask about ingredients, timing, or technique—or say "hello lets start" to spin up a fresh planning sequence.',
  ].join("\n");
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([initialMessage]);
  const [stage, setStage] = useState<AgentStage>("waiting");
  const [input, setInput] = useState("");
  const [answers, setAnswers] = useState<Answers>({ ...emptyAnswers });
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const pushAssistantMessage = useCallback((content: string) => {
    setMessages((prev) => [...prev, { role: "assistant", content }]);
  }, []);

  const startSequence = useCallback(() => {
    setAnswers({ ...emptyAnswers });
    setStage("collecting");
    setCurrentQuestionIndex(0);
    pushAssistantMessage(
      "Fantastic! I'll guide the research. First, I want to understand your goal so we can find targeted resources.",
    );
    pushAssistantMessage(questionFlow[0].prompt);
  }, [pushAssistantMessage]);

  const handleAgentResponse = useCallback(
    (rawMessage: string) => {
      const trimmed = rawMessage.trim();
      if (!trimmed) {
        return;
      }
      const normalized = trimmed.toLowerCase().replace(/\s+/g, " ");
      const startPhrasePresent = normalized.includes("hello lets start");

      if (startPhrasePresent) {
        startSequence();
        return;
      }

      if (stage === "waiting") {
        pushAssistantMessage(
          'Say "hello lets start" whenever you want me to begin the cooking research planning.',
        );
        return;
      }

      if (stage === "collecting") {
        const activeQuestion = questionFlow[currentQuestionIndex];
        const updatedAnswers = {
          ...answers,
          [activeQuestion.key]: trimmed,
        };
        setAnswers(updatedAnswers);

        const nextIndex = currentQuestionIndex + 1;
        if (nextIndex < questionFlow.length) {
          const acknowledgement = getAcknowledgement(activeQuestion.key, trimmed);
          const nextQuestion = questionFlow[nextIndex].prompt;
          pushAssistantMessage(`${acknowledgement}\n\n${nextQuestion}`);
          setCurrentQuestionIndex(nextIndex);
          return;
        }

        // All questions answered
        pushAssistantMessage(
          `${getAcknowledgement(activeQuestion.key, trimmed)}\n\nSynthesizing your research blueprint...`,
        );
        const summary = generateResearchSummary(updatedAnswers);
        pushAssistantMessage(summary);
        setCurrentQuestionIndex(nextIndex);
        setStage("completed");
        return;
      }

      if (stage === "completed") {
        const followUp = createFollowUp(trimmed, answers);
        pushAssistantMessage(followUp);
      }
    },
    [answers, currentQuestionIndex, pushAssistantMessage, stage, startSequence],
  );

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmed = input.trim();
      if (!trimmed) {
        return;
      }

      setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
      setInput("");
      handleAgentResponse(trimmed);
    },
    [input, handleAgentResponse],
  );

  const stageLabel = useMemo(() => {
    switch (stage) {
      case "waiting":
        return "Idle · waiting for \"hello lets start\"";
      case "collecting":
        return `Collecting context (${currentQuestionIndex + 1}/${questionFlow.length})`;
      case "completed":
        return "Plan delivered · ready for follow-ups";
      default:
        return "Working";
    }
  }, [currentQuestionIndex, stage]);

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <div className={styles.header}>
          <div className={styles.titleBlock}>
            <h1>Cooking Researcher Agent</h1>
            <p>
              Share your goals and pantry realities—this agent will map out a focused research plan so you can cook
              confidently.
            </p>
          </div>
          <div className={styles.stateBadge}>
            <span aria-hidden="true">●</span>
            {stageLabel}
          </div>
        </div>

        <section className={styles.conversation}>
          <div className={styles.messages}>
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`${styles.bubble} ${message.role === "assistant" ? styles.assistant : styles.user}`}
              >
                {message.content}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <div className={styles.inputArea}>
            <form onSubmit={handleSubmit}>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                className={styles.textInput}
                placeholder='Type here… (hint: say "hello lets start" to begin)'
                aria-label="Message the cooking researcher agent"
              />
              <button
                type="submit"
                className={styles.submitButton}
                disabled={!input.trim()}
              >
                Send
              </button>
            </form>
          </div>
        </section>

        <div className={styles.helper}>
          Tip: The agent thrives on specifics—ingredients, dietary goals, skill level, and any logistical quirks make the
          research sharper.
        </div>

        <footer className={styles.footer}>Built for responsive cooking research sessions.</footer>
      </main>
    </div>
  );
}
