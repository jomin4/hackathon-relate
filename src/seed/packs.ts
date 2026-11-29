/**
 * Curriculum packs: ready-made sets of concepts with their prerequisites.
 * A new brain is empty. A pack is loaded only when the learner asks for one
 * (the add_curriculum tool, or `npm run seed -- backend`). Everything in a pack
 * starts unlearned, so next_question has a path to walk.
 */
import { CONCEPTS, REGIONS } from "./concepts.js";

export type PackConcept = { id: string; name: string; topic: string; summary: string; requires: string[] };
export type Pack = {
  id: string;
  domain: { name: string; description: string };
  topics: { name: string; description: string }[];
  concepts: PackConcept[];
};

const c = (id: string, name: string, topic: string, summary: string, requires: string[] = []): PackConcept => ({
  id, name, topic, summary, requires,
});

const backend: Pack = {
  id: "backend",
  domain: { name: "Backend", description: "Building and running server-side systems" },
  topics: REGIONS,
  concepts: CONCEPTS.map(({ region, ...rest }) => ({ ...rest, topic: region })),
};

const ai: Pack = {
  id: "ai",
  domain: { name: "AI", description: "Building with language models" },
  topics: [
    { name: "Foundations", description: "What a language model is and how it produces text" },
    { name: "Prompting", description: "Getting reliable output from a model" },
    { name: "Retrieval", description: "Giving a model knowledge it was not trained on" },
    { name: "Agents", description: "Models that call tools and act in steps" },
  ],
  concepts: [
    c("ai-token", "Token", "Foundations", "The unit of text a model reads and writes; cost and limits are counted in tokens."),
    c("ai-embedding", "Embedding", "Foundations", "A vector that places text so that similar meanings are close together.", ["ai-token"]),
    c("ai-attention", "Attention", "Foundations", "Each token weighs every other token to decide what matters for it.", ["ai-embedding"]),
    c("ai-transformer", "Transformer", "Foundations", "Stacked attention layers that predict the next token.", ["ai-attention"]),
    c("ai-context-window", "Context window", "Foundations", "The most tokens a model can take in at once.", ["ai-token"]),
    c("ai-temperature", "Temperature", "Foundations", "How much randomness is used when picking the next token.", ["ai-transformer"]),
    c("ai-system-prompt", "System prompt", "Prompting", "Instructions that set the model's role before the conversation.", ["ai-context-window"]),
    c("ai-few-shot", "Few-shot prompting", "Prompting", "Showing a few worked examples in the prompt.", ["ai-system-prompt"]),
    c("ai-structured-output", "Structured output", "Prompting", "Making the model answer in a schema a program can parse.", ["ai-system-prompt"]),
    c("ai-hallucination", "Hallucination", "Prompting", "A fluent answer that is not supported by any source.", ["ai-temperature"]),
    c("ai-vector-search", "Vector search", "Retrieval", "Finding the stored embeddings nearest to a query embedding.", ["ai-embedding"]),
    c("ai-chunking", "Chunking", "Retrieval", "Splitting documents into pieces small enough to retrieve and fit.", ["ai-context-window"]),
    c("ai-rag", "RAG", "Retrieval", "Retrieving relevant text and putting it in the prompt before answering.", ["ai-vector-search", "ai-chunking", "ai-hallucination"]),
    c("ai-graph-rag", "GraphRAG", "Retrieval", "Following relationships from the retrieved items to gather connected context.", ["ai-rag"]),
    c("ai-tool-use", "Tool use", "Agents", "The model asks the program to run a function and reads the result.", ["ai-structured-output"]),
    c("ai-agent-loop", "Agent loop", "Agents", "Calling the model repeatedly, running its tool calls, until the task is done.", ["ai-tool-use"]),
    c("ai-mcp", "Model Context Protocol", "Agents", "A standard way for an agent to discover and call tools on a server.", ["ai-tool-use"]),
    c("ai-agent-memory", "Agent memory", "Agents", "Storing facts outside the context window and retrieving them later.", ["ai-agent-loop", "ai-rag"]),
  ],
};

const frontend: Pack = {
  id: "frontend",
  domain: { name: "Frontend", description: "Building what runs in the browser" },
  topics: [
    { name: "Web platform", description: "What the browser gives you" },
    { name: "React", description: "Describing UI as a function of state" },
    { name: "Performance", description: "Making pages load and respond fast" },
  ],
  concepts: [
    c("fe-dom", "DOM", "Web platform", "The tree of objects the browser builds from HTML and scripts can change."),
    c("fe-box-model", "Box model", "Web platform", "Every element is a box of content, padding, border and margin.", ["fe-dom"]),
    c("fe-flexbox", "Flexbox", "Web platform", "Laying out items along one axis with shared free space.", ["fe-box-model"]),
    c("fe-event-bubbling", "Event bubbling", "Web platform", "An event travels from its target up through its ancestors.", ["fe-dom"]),
    c("fe-fetch", "Fetch and promises", "Web platform", "Requesting data without blocking, and reacting when it arrives.", ["fe-dom"]),
    c("fe-component", "Component", "React", "A function that returns UI for the props it is given.", ["fe-dom"]),
    c("fe-state", "State", "React", "Data a component owns; changing it renders the component again.", ["fe-component"]),
    c("fe-virtual-dom", "Reconciliation", "React", "Comparing the new UI tree with the last one and changing only what differs.", ["fe-state"]),
    c("fe-effect", "Effects", "React", "Code that runs after render to sync with something outside React.", ["fe-state", "fe-fetch"]),
    c("fe-memoization", "Memoization", "React", "Skipping a recalculation or re-render when the inputs did not change.", ["fe-virtual-dom"]),
    c("fe-critical-path", "Critical rendering path", "Performance", "The steps from HTML to pixels: parse, style, layout, paint.", ["fe-box-model"]),
    c("fe-code-splitting", "Code splitting", "Performance", "Loading only the script a page needs, the rest on demand.", ["fe-component"]),
    c("fe-web-vitals", "Core Web Vitals", "Performance", "Measured load, responsiveness and layout stability of a real page.", ["fe-critical-path"]),
  ],
};

export const PACKS: Record<string, Pack> = { backend, ai, frontend };
