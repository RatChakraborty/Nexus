import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CaseStudyView } from "@/components/work/CaseStudyView";
import { getProject } from "@/lib/content/registry";
import cs from "@/components/work/CaseStudy.module.css";
import styles from "./nexus.module.css";

const project = getProject("nexus");

export const metadata: Metadata = {
  title: "NEXUS",
  description: project?.summary,
  alternates: { canonical: "/nexus" },
  openGraph: { title: "NEXUS", description: project?.summary, url: "/nexus", type: "article" },
};

const REPLY_STEPS = [
  ["Find the answer", "The keyword responder reads the question and the conversation so far, and picks the matching facts from the site's approved content. It also decides which actions to offer, such as opening a project."],
  ["Show it", "That grounded answer appears straight away. With the on-device model off (the default), this is the whole story."],
  ["Reword it (optional)", "If you switched the on-device model on and your browser has WebGPU, it rewrites the answer for your question in a web worker on your device. It gets a few seconds; if it needs longer, you get the grounded answer at once. Without WebGPU it would take over a minute, so it isn't used."],
  ["Check it", "Every number in the reworded reply must appear in the approved text, and the reply must pass the wording rules. If it doesn't, you keep the grounded answer."],
  ["Act", "Actions are typed and allowlisted. The browser validates each one, and if you navigate yourself in the meantime, stale actions are cancelled."],
] as const;

const LEVERS = [
  ["Distillation into SmolLM2-360M", "Kept", "Trained only on teacher answers that a fact-checker verified. The student beat its teacher."],
  ["4-bit weights", "Kept", "Standard 4-bit block quantization of every linear layer."],
  ["4-bit embedding table", "Kept", "Rewritten with standard ONNX operations so it also loads without WebGPU."],
  ["Half-precision scales", "Kept", "Saves 26 MB with no measurable loss."],
  ["Layer pruning", "Rejected", "Even removing 4 of 32 layers, with retraining, let fabricated sentences past the check."],
  ["Low-rank factorisation", "Rejected", "Factorising the MLP layers destroyed the model at every rank tried."],
  ["Vocabulary cut", "Rejected", "Looked free in development; the frozen test showed it misspelling visitors' own words."],
] as const;

export default function NexusPage() {
  if (!project) notFound();
  const extra = (
    <>
      <section id="how-it-answers" className={cs.section}>
        <h2>How a reply is made</h2>
        <ol className={styles.steps}>
          {REPLY_STEPS.map(([title, body]) => (
            <li key={title}>
              <h3>{title}</h3>
              <p>{body}</p>
            </li>
          ))}
        </ol>
        <p>
          The model is the smallest part of the system. It never decides what is true or what happens on the page, so it can be swapped
          without changing what NEXUS knows.
        </p>
      </section>

      <section id="model" className={cs.section}>
        <h2>The on-device model</h2>
        <p>
          The first on-device model, a fine-tuned Qwen2.5-0.5B, was a 775 MB download: too heavy to ask a visitor for. The research question
          was how small the model could get without inventing facts more often. Each step below was kept only if a frozen test set, untouched
          by every earlier decision, agreed.
        </p>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <caption>Frozen final test: 231 unseen phrasings, judged by a DeBERTa-v3 NLI fact-checker.</caption>
            <thead>
              <tr>
                <th scope="col">Model</th>
                <th scope="col">Download</th>
                <th scope="col">Shown and fully supported</th>
                <th scope="col">Unsupported sentence shown</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Qwen2.5-0.5B, fine-tuned (before)</th>
                <td className="mono">775 MB</td>
                <td className="mono">86.1 %</td>
                <td className="mono">0.9 %</td>
              </tr>
              <tr className={styles.chosen}>
                <th scope="row">SmolLM2-360M, distilled and compressed (now)</th>
                <td className="mono">238 MB</td>
                <td className="mono">94.4 %</td>
                <td className="mono">0.9 %</td>
              </tr>
            </tbody>
          </table>
        </div>
        <h3 className={cs.subhead}>What was tried</h3>
        <ul className={styles.levers}>
          {LEVERS.map(([name, verdict, note]) => (
            <li key={name}>
              <span className={styles.lever}>{name}</span>
              <span className={styles.verdict} data-kept={verdict === "Kept" || undefined}>
                {verdict}
              </span>
              <span className={styles.leverNote}>{note}</span>
            </li>
          ))}
        </ul>
        <p>
          The takeaway: for a narrow, grounded task, a small specialised model trained on verified answers can match or beat a model three
          times its size. This was not compared against large hosted models; it is a claim about this task, not general ability.
        </p>
      </section>

      <section id="voice-privacy" className={cs.section}>
        <h2>Voice and privacy</h2>
        <p>
          NEXUS speaks with your browser&apos;s best built-in voice by default. You can switch on a natural voice that is generated on
          your device: Kokoro-82M (Apache-2.0) where your browser has WebGPU, and Piper (MIT) with the LibriTTS-R voice (CC BY 4.0)
          otherwise, which is fast enough on an ordinary CPU to start speaking in about a second. Speech recognition, where you use it,
          is your browser&apos;s own.
        </p>
        <p>
          Questions are answered from the site&apos;s own content. With the on-device model and natural voice, the model files come from
          Hugging Face once and are cached by your browser; your questions are not sent to any model provider.
        </p>
      </section>
    </>
  );
  return (
    <CaseStudyView
      project={project}
      crumb={{ href: "/", label: "Home" }}
      extra={extra}
      extraToc={[
        ["how-it-answers", "How a reply is made"],
        ["model", "On-device model"],
        ["voice-privacy", "Voice & privacy"],
      ]}
    />
  );
}
