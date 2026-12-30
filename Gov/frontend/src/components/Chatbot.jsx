import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Send, X } from 'lucide-react';
import BrandMark from './BrandMark';
import { SOCKET_URL } from '../config/api';
import { readSessionUser } from '../utils/storage';

const Chatbot = () => {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([{ text: t('chatbot_greeting'), isBot: true }]);
  const [input, setInput] = useState('');
  const [socket, setSocket] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const currentStreamId = useRef(null);

  useEffect(() => {
    const newSocket = io(SOCKET_URL, { withCredentials: true });
    setSocket(newSocket);

    newSocket.on('chatbot_response', (data) => {
      setIsLoading(false);
      setMessages((prev) => [...prev, { text: data.text, isBot: true }]);
    });

    newSocket.on('chatbot_chunk', (data) => {
      setIsLoading(false);
      const { text, interactionId } = data;

      setMessages((prev) => {
        const lastMsg = prev[prev.length - 1];
        if (lastMsg && lastMsg.isBot && currentStreamId.current === interactionId) {
          const updatedMessages = [...prev];
          updatedMessages[updatedMessages.length - 1] = { ...lastMsg, text: lastMsg.text + text };
          return updatedMessages;
        }
        currentStreamId.current = interactionId;
        return [...prev, { text, isBot: true, interactionId }];
      });
    });

    newSocket.on('chatbot_response_complete', () => {
      currentStreamId.current = null;
      setIsLoading(false);
    });

    return () => newSocket.close();
  }, []);

  useEffect(() => {
    setMessages((prev) =>
      prev.length === 1 && prev[0].isBot ? [{ text: t('chatbot_greeting'), isBot: true }] : prev
    );
  }, [t]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleSend = () => {
    if (!input.trim() || isLoading) return;

    setMessages((prev) => [...prev, { text: input, isBot: false }]);
    setIsLoading(true);

    if (socket) {
      const userInfo = readSessionUser();
      socket.emit('chatbot_query', {
        query: input,
        context: `Page: ${window.location.pathname}. Role: ${userInfo ? userInfo.userType : 'guest'}.`,
      });
    }

    setInput('');
  };

  return (
    <div className="cs-chat">
      {isOpen && (
        <div className="cs-chat-panel" role="dialog" aria-label={t('chatbot_title')}>
          <div className="cs-chat-head on-dark">
            <BrandMark size={34} />
            <h3>{t('chatbot_title')}</h3>
            <button
              type="button"
              className="cs-btn cs-btn-ghost cs-btn-sm cs-btn-icon"
              onClick={() => setIsOpen(false)}
              aria-label={t('close')}
            >
              <X size={18} strokeWidth={1.8} />
            </button>
          </div>

          <div className="cs-chat-log" aria-live="polite">
            {messages.map((msg, i) => (
              <div key={i} className={`cs-chat-msg ${msg.isBot ? '' : 'is-mine'}`}>
                {msg.isBot ? (
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{
                      a: ({ node: _n, children, ...props }) => (
                        <a className="cs-link" {...props}>
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {msg.text}
                  </ReactMarkdown>
                ) : (
                  msg.text
                )}
              </div>
            ))}

            {isLoading && (
              <div className="cs-chat-msg cs-chat-typing">
                <span className="sr-only">{t('loading')}</span>
                <i />
                <i />
                <i />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          <p className="cs-ai-note" style={{ padding: '0 16px' }}>{t('chatbot_note')}</p>
          <div className="cs-chat-form">
            <input
              type="text"
              className="cs-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder={t('chatbot_placeholder')}
              aria-label={t('chatbot_placeholder')}
            />
            <button
              type="button"
              className="cs-btn cs-btn-accent cs-btn-icon"
              style={{ width: '44px', height: '44px', flexShrink: 0 }}
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              aria-label={t('send')}
            >
              <Send size={18} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        className="cs-btn cs-chat-toggle"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? t('close') : t('chatbot_title')}
      >
        {isOpen ? <X size={20} strokeWidth={1.8} /> : <MessageSquare size={20} strokeWidth={1.8} />}
        <span>{isOpen ? t('close') : t('chatbot_title')}</span>
      </button>
    </div>
  );
};

export default Chatbot;
