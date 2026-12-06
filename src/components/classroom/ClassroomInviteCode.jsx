import { useState } from 'react';

export default function ClassroomInviteCode({ code }) {
  const [copyStatus, setCopyStatus] = useState('');

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus('Copied.');
    } catch {
      setCopyStatus('Select and copy the code.');
    }
  }

  return (
    <div className="space-y-1.5 text-left text-xs text-[#B9B0A8]">
      <div className="font-semibold text-[#F1E7D8]">Classroom invite code</div>
      <div className="flex flex-wrap items-center gap-2">
        <code className="select-all break-all text-sm font-bold text-[#19B978]">{code}</code>
        <button
          type="button"
          onClick={copyCode}
          className="rounded-lg border border-white/20 px-2.5 py-1 text-xs text-white hover:bg-white/10"
        >
          Copy invite code
        </button>
        <span role="status">{copyStatus}</span>
      </div>
      <p>Students enter this code under Join classroom to see your shared papers, notes, and quizzes.</p>
    </div>
  );
}
