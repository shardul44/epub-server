import { useSearchParams } from 'react-router-dom';
import { Sparkles, Radio, UserCircle } from 'lucide-react';
import AiConfig from '../AiConfig';
import TtsManagement from '../TtsManagement';
import AdminProfileSettings from './AdminProfileSettings';
import '../AiConfig.css';
import '../TtsManagement.css';
import './PlatformSetting.css';

const TABS = [
  { id: 'profile', label: 'My profile', Icon: UserCircle },
  { id: 'config', label: 'Configuration settings', Icon: Sparkles },
  { id: 'tts', label: 'TTS Management', Icon: Radio },
];

/**
 * Platform admin Settings — profile logo, AI configuration, and TTS management.
 */
export default function PlatformSetting() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const activeTab =
    tabParam === 'tts' ? 'tts' : tabParam === 'config' ? 'config' : 'profile';

  function selectTab(tabId) {
    if (tabId === 'profile') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: tabId }, { replace: true });
    }
  }

  return (
    <div className="pst-root">
      <div className="pst-inner">
        <header className="pst-head">
          <h1 className="pst-title">Settings</h1>
          <p className="pst-sub">Update your profile logo and configure platform-wide defaults.</p>
        </header>

        <nav className="pst-tabs" role="tablist" aria-label="Settings sections">
          {TABS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`pst-tab${isActive ? ' pst-tab--active' : ''}`}
                onClick={() => selectTab(id)}
              >
                <Icon size={16} aria-hidden />
                {label}
              </button>
            );
          })}
        </nav>

        <section
          className={`pst-panel${activeTab === 'tts' ? ' pst-tts-slot' : ''}`}
          aria-label={
            activeTab === 'tts'
              ? 'TTS configuration'
              : activeTab === 'config'
                ? 'AI Configuration'
                : 'My profile'
          }
          role="tabpanel"
        >
          {activeTab === 'profile' && <AdminProfileSettings />}
          {activeTab === 'config' && <AiConfig embedded />}
          {activeTab === 'tts' && <TtsManagement embedded />}
        </section>
      </div>
    </div>
  );
}
