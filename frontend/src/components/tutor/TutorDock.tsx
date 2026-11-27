
import { useState } from "react";
import {
  Sparkles,
  MessageCircle,
  Mic,
  Send,
} from "lucide-react";
import type { TutorMessage } from "../../services/mockTutor";

type Props = {
  messages: TutorMessage[];
};

export default function TutorDock({ messages }: Props) {
  const [mode, setMode] = useState<"chat" | "voice">("chat");

  return (
    <aside className="tutor-dock">
      <header className="tutor-header">
        <div className="tutor-logo">
          <Sparkles size={20} />
        </div>

        <div>
          <strong>AI Math Tutor</strong>
          <small>Demo mode · Not connected</small>
        </div>
      </header>

      <div className="tutor-tabs">
        <button
          className={mode === "chat" ? "active" : ""}
          onClick={() => setMode("chat")}
        >
          <MessageCircle size={15} />
          Chat
        </button>

        <button
          className={mode === "voice" ? "active" : ""}
          onClick={() => setMode("voice")}
        >
          <Mic size={15} />
          Voice
        </button>
      </div>

      {mode === "chat" ? (
        <>
          <div className="tutor-messages">
            {messages.length === 0 ? (
              <div className="empty-chat">
                <Sparkles size={30} />
                <h3>Your personal math tutor</h3>
                <p>
                  Select an object on the page and
                  choose Explain, Check, or Hint.
                </p>
              </div>
            ) : (
              messages.map((message) => (
                <div
                  key={message.id}
                  className={`message ${message.role}`}
                >
                  {message.context && (
                    <div className="context-chip">
                      {message.context}
                    </div>
                  )}

                  <div className="message-content">
                    {message.text}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="tutor-input">
            <input
              placeholder="Chat input coming soon..."
              aria-label="Chat input coming soon"
              disabled
            />
            <button aria-label="Send" disabled>
              <Send size={17} />
            </button>
          </div>
        </>
      ) : (
        <div className="voice-content">
          <div className="voice-orb">
            <Mic size={36} />
          </div>

          <h3>Voice Tutor</h3>

          <p>
            Soon you'll be able to talk naturally
            with your mathematics tutor while
            solving problems on the canvas.
          </p>

          <button disabled>
            Start conversation
          </button>

          <small>Audio connection not implemented yet</small>
        </div>
      )}
    </aside>
  );
}
