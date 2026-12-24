import { useEffect, useState } from 'react';
import type { AgentState } from '../core/types';
import type { I18nKey } from '../core/i18n';
import type { T } from './App';

const PORT = 47891;
const ENDPOINT = `http://127.0.0.1:${PORT}/event`;

const STATES: { id: AgentState; key: I18nKey; icon: string }[] = [
  { id: 'thinking', key: 'hook_state_thinking', icon: '🤔' },
  { id: 'done', key: 'hook_state_done', icon: '🎉' },
  { id: 'error', key: 'hook_state_error', icon: '💥' },
  { id: 'idle', key: 'hook_state_idle', icon: '😴' },
];

const CLAUDE_TEMPLATE = `{
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "curl -s -X POST ${ENDPOINT} -H \\"Content-Type: application/json\\" -d \\"{\\\\\\"state\\\\\\":\\\\\\"thinking\\\\\\"}\\""
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "curl -s -X POST ${ENDPOINT} -H \\"Content-Type: application/json\\" -d \\"{\\\\\\"state\\\\\\":\\\\\\"done\\\\\\"}\\""
          }
        ]
      }
    ],
    "PostToolUseFailure": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "curl -s -X POST ${ENDPOINT} -H \\"Content-Type: application/json\\" -d \\"{\\\\\\"state\\\\\\":\\\\\\"error\\\\\\"}\\""
          }
        ]
      }
    ]
  }
}`;

const PS_TEMPLATE = `$body = @{ state = 'thinking'; message = 'Reading files' } | ConvertTo-Json
Invoke-RestMethod -Uri ${ENDPOINT} -Method Post -ContentType 'application/json' -Body $body`;

const VSCODE_TEMPLATE = `{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "MemePet: thinking",
      "type": "shell",
      "command": "curl -s -X POST ${ENDPOINT} -H \\"Content-Type: application/json\\" -d \\"{\\\\\\"state\\\\\\":\\\\\\"thinking\\\\\\"}\\"",
      "problemMatcher": []
    },
    {
      "label": "MemePet: done",
      "type": "shell",
      "command": "curl -s -X POST ${ENDPOINT} -H \\"Content-Type: application/json\\" -d \\"{\\\\\\"state\\\\\\":\\\\\\"done\\\\\\"}\\"",
      "problemMatcher": []
    }
  ]
}`;

async function copyText(s: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(s);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = s;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function HookTab({ t }: { t: T }) {
  const [running, setRunning] = useState<boolean | null>(null);
  const [state, setState] = useState<AgentState>('thinking');
  const [message, setMessage] = useState('');
  const [result, setResult] = useState<'ok' | 'fail' | ''>('');
  const [copied, setCopied] = useState('');

  useEffect(() => {
    let alive = true;
    const ping = () => {
      fetch(`http://127.0.0.1:${PORT}/health`)
        .then((r) => r.ok)
        .catch(() => false)
        .then((ok) => {
          if (alive) setRunning(ok);
        });
    };
    ping();
    const timer = window.setInterval(ping, 3000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  async function send() {
    setResult('');
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state, message: message.trim() || undefined }),
      });
      setResult(r.ok ? 'ok' : 'fail');
    } catch {
      setResult('fail');
    }
  }

  async function copy(name: string, text: string) {
    const ok = await copyText(text);
    if (ok) {
      setCopied(name);
      window.setTimeout(() => setCopied(''), 1600);
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="row between">
          <div>
            <h2>{t('hook_title')}</h2>
            <p className="muted">{t('hook_hint')}</p>
          </div>
          <span className={`pill ${running ? 'pill-ok' : 'pill-off'}`}>
            {running === null ? '…' : running ? `● ${t('hook_status_running')}` : `○ ${t('hook_status_stopped')}`}
          </span>
        </div>

        <div className="endpoint-row">
          <code className="endpoint">{ENDPOINT}</code>
          <button className="btn btn-sm" onClick={() => copy('endpoint', ENDPOINT)}>
            {copied === 'endpoint' ? t('common_copied') : t('common_copy')}
          </button>
        </div>

        <div className="label">{t('hook_send_test')}</div>
        <div className="test-row">
          <div className="seg seg-emoji">
            {STATES.map((s) => (
              <button key={s.id} className={`seg-btn ${state === s.id ? 'seg-active' : ''}`} title={t(s.key)} onClick={() => setState(s.id)}>
                {s.icon} <span className="seg-text">{t(s.key)}</span>
              </button>
            ))}
          </div>
          <input
            className="input"
            placeholder={t('hook_message')}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
          />
          <button className="btn btn-primary" onClick={send}>
            {t('common_test')}
          </button>
        </div>
        {result && <div className={`result ${result === 'ok' ? 'result-ok' : 'result-fail'}`}>{result === 'ok' ? t('hook_test_ok') : t('hook_test_fail')}</div>}
      </section>

      <section className="card">
        <h2>{t('hook_template_claude')}</h2>
        <pre className="code">{CLAUDE_TEMPLATE}</pre>
        <button className="btn btn-sm" onClick={() => copy('claude', CLAUDE_TEMPLATE)}>
          {copied === 'claude' ? t('common_copied') : t('common_copy')}
        </button>
      </section>

      <section className="card">
        <h2>{t('hook_template_powershell')}</h2>
        <pre className="code">{PS_TEMPLATE}</pre>
        <button className="btn btn-sm" onClick={() => copy('ps', PS_TEMPLATE)}>
          {copied === 'ps' ? t('common_copied') : t('common_copy')}
        </button>
      </section>

      <section className="card">
        <h2>{t('hook_template_vscode')}</h2>
        <pre className="code">{VSCODE_TEMPLATE}</pre>
        <button className="btn btn-sm" onClick={() => copy('vscode', VSCODE_TEMPLATE)}>
          {copied === 'vscode' ? t('common_copied') : t('common_copy')}
        </button>
      </section>
    </div>
  );
}
