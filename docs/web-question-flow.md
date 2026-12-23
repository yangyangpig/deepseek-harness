# One Web Question, End to End

English | [中文](web-question-flow.zh.md)

A Web question does not call a model directly. The browser submits through the Conversation service and remote Session API; the Host admits the message to an Agent; Agent Loop builds requests, consumes model streams, and runs tools; Session events and transient Assistant frames return to the browser for display.

```mermaid
flowchart LR
    A[Browser input and submit] --> B[Conversation service sendSession]
    B --> C[Client Session prompt]
    C --> D[Host SessionController prompt]
    D --> E[Validate and admit attachments]
    E --> F[Agent followup or steer]
    F --> G[Agent Loop turn and step]
    G --> H[Assemble prompt, tools, and Session history]
    H --> I[Prepared LLM call and stream]
    I --> J{Tool calls?}
    J -->|Yes| K[Execute tools and append results]
    K --> G
    J -->|No| L[Commit assistant/message]
    I -. transient assistant frames .-> M[Session follow stream]
    L --> M
    M --> N[Client folds events into Conversation]
    N --> O[Chat view renders answer]
```

The flow carries two kinds of output: transient stream frames for responsive display and durable Session events for history, reconnect, and recovery. A completed model attempt is settled as `assistant/message`; failed attempts use `assistant/attempt`. Tool calls and results are durable events and become part of the next derived request.

## Knowledge by stage

| Stage | Knowledge to understand | Owning docs | Source entry points | Practice |
| --- | --- | --- | --- | --- |
| **1. Web input and submit** | Draft state, keyboard and button submission, queue versus steer, attachment upload and ordering, and when a draft is cleared. | [Conversation package](../packages/client/ui-conversation/README.md), [Session Controller](../packages/api/session-controller/README.md) | `packages/client/ui-conversation/src/client/input/editor/keymap.ts`, `src/client/input/editor/view-binding.ts`, `src/client/service.ts` (`sendSession`) | Trace a text-only submission and note the selected mode, request id, acceptance signal, and draft retirement. |
| **2. Client Session and remote call** | The client creates a local submission echo, invokes the generated remote Session method, and correlates acceptance and failure by request id. | [Session Controller](../packages/api/session-controller/README.md) | `packages/api/session-controller/src/client/sessions/session.ts` (`beginSubmission`, `prompt`), `src/client/sessions/remotes.ts`, `src/client/transport.ts` | Follow `Session.prompt()` to its remote request; record session id, content parts, mode, time zone, and request id. |
| **3. Host validation and admission** | The Host validates prompt content and time zone, resolves the live Agent, resolves staged file receipts and image policy, admits attachment content, then sends the message through queue or steer. | [Session Controller](../packages/api/session-controller/README.md), [defensive patterns](defensive-patterns/README.md) | `packages/api/session-controller/src/index.ts` (`prompt` Remote), `src/commands.ts` (`prompt`), `src/agent.ts` | Trace duplicate-request recovery, attachment admission, and `agent.followup()` versus `agent.steer()`. |
| **4. Turn and Step lifecycle** | A Turn can contain multiple Steps. One Step is a model request and the tool work it triggers; the inbox determines whether another Step is owed. Cancellation and failures settle the turn explicitly. | [Agent lifecycle](agent-lifecycle.md), [Agent Loop](../packages/core/agent-loop/README.md) | `packages/core/agent-loop/src/agent.ts` (`preStep`, `turn`, `step`) | Follow `turn/start`, `step/start`, `step/end`, and `turn/end`; identify the conditions that continue the loop. |
| **5. Context and request assembly** | Prompt assembly combines the selected model, Session history, system prompt, admitted tool schemas, runtime context, and accepted user input. Model-visible input must be reconstructable from Session events. | [Agent Loop](../packages/core/agent-loop/README.md), [Session](../packages/core/session/README.md), [LLM subsystem](subsystems/llm-streaming.md) | `packages/core/agent-loop/src/agent.ts` (`preStep`, request construction, `deriveMessages`); `packages/core/session/src/` | Locate `system/message`, `user/message`, `request/header`, and `request/context`; explain which request data each preserves. |
| **6. Model call and streaming** | `prepareCall()` binds provider behavior and capabilities before admission; `llm/stream` returns typed chunks; the loop assembles them and handles stream errors, retries, and cancellation. | [LLM streaming](subsystems/llm-streaming.md), [DeepSeek adapter](../packages/llm/llm-deepseek/README.md) | `packages/core/agent-loop/src/agent.ts`; `packages/llm/llm-deepseek/src/adapter.ts`, `serialize.ts`, `translate.ts` | Follow one text chunk and one tool-call chunk from provider decoding to Agent Loop handling. |
| **7. Tool calls and multi-step loop** | Assistant tool calls go through tool policy and execution. Results are appended in model order; the next Step derives history containing the call and result. | [Tool execution pipeline](tool-execution-pipeline.md), [Tools subsystem](subsystems/tools.md), [Agent Loop](../packages/core/agent-loop/README.md) | `packages/core/agent-loop/src/agent.ts` (`tools.execute`); registered implementations under `packages/` | Trace one `tool-call` block through `tool/call`, execution, `tool/result`, and the next model request. |
| **8. Assistant settlement and Session** | Transient chunks are not durable conversation history. Successful output settles as `assistant/message` with its compact stream and usage; failed or cancelled attempts settle as `assistant/attempt` or an interrupted message. | [Session](../packages/core/session/README.md), [Session persistence](../packages/session/session-persistence/README.md) | `packages/core/agent-loop/src/agent.ts`, `src/assistant-stream.ts`, `packages/core/session/src/` | Compare transient frames with the committed settlement and inspect how a cancelled prefix is retained. |
| **9. Follow and render in Web** | The Host follow stream combines durable Session events with transient Assistant frames. Client code folds frames with their matching settlement, updates Session state, assembles Conversation nodes, and renders Chat nodes. | [Session Controller](../packages/api/session-controller/README.md), [Conversation nodes](../packages/client/ui-chat/src/client/conversation-nodes/README.md) | Host: `packages/api/session-controller/src/index.ts` (`follow`), `src/history/`; client: `src/client/sessions/assistant-stream.ts`, `packages/client/ui-conversation/src/client/conversation/assembler.ts`, `packages/client/ui-chat/src/client/chat/` | Trace a chunk to the live UI and the settlement to durable history; explain how a reconnect baseline restores an active stream. |

## Concepts across the flow

- **Session is the source of durable conversation facts.** User messages, request metadata, tool calls and results, and Assistant settlements are events. The derived message history is what the model sees.
- **Agent Loop owns the model/tool cycle.** A prompt may take several model Steps when the model requests tools or new steering arrives.
- **Model-visible input must be logged.** When tracing a request, verify where each input came from in the Session log; this makes replay and recovery possible.
- **Transient output and durable settlement have different jobs.** Assistant stream frames make output visible quickly; settled events support history and reconstruction.
- **Conversation assembly separates event meaning from rendering.** The Session Controller transports state, Conversation assembles nodes, and Chat components render them.
- **Queue and steer are delivery semantics.** Queue waits for a later Turn; steer targets the next Step and can interrupt active generation. Neither directly invokes the model.

## Suggested source-reading order

1. `packages/client/ui-conversation/src/client/input/editor/keymap.ts` and `packages/client/ui-conversation/src/client/service.ts` — gesture to submission orchestration.
2. `packages/api/session-controller/src/client/sessions/session.ts` and `packages/api/session-controller/src/client/transport.ts` — client Session to remote transport.
3. `packages/api/session-controller/src/index.ts` and `packages/api/session-controller/src/commands.ts` — Host endpoint and prompt admission.
4. `packages/core/agent-loop/src/agent.ts` — inbox, Turn/Step, request, streaming, and tools.
5. `packages/core/session/src/` and `packages/session/session-persistence/` — event projection and durability.
6. `packages/api/session-controller/src/history/` and `src/client/sessions/assistant-stream.ts` — Host follow and client stream folding.
7. `packages/client/ui-conversation/src/client/conversation/` and `packages/client/ui-chat/src/client/chat/` — Conversation assembly and rendering.

A useful exercise is: for the question “Read a file and summarize it,” draw every hop from Enter to the rendered answer, then annotate each durable Session event and each transient frame. Identify which tool provider reads the file in the selected profile.
