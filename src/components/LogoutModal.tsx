import React from 'react';
import { LogOut, X, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../types';

interface LogoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmLogout: () => void;
  authUser: AuthUser;
}

export const LogoutModal: React.FC<LogoutModalProps> = ({
  isOpen,
  onClose,
  onConfirmLogout,
  authUser,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-2xl p-6 text-left space-y-5">
        <div className="flex items-start justify-between">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/40 flex items-center justify-center text-rose-600 dark:text-rose-400">
            <LogOut className="w-6 h-6" />
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#64748B] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div>
          <h3 className="text-lg font-bold text-[#1E293B] dark:text-white">
            Sign out of CareerOrbit AI?
          </h3>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 leading-relaxed">
            You are signed in as{' '}
            <span className="font-semibold text-[#1E293B] dark:text-slate-200">{authUser.name}</span> ({authUser.email}). All profile updates, saved opportunities, and applications are safely stored in the SQLite database.
          </p>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-900 border border-[#E2E8F0] dark:border-slate-800 text-xs text-[#64748B] dark:text-slate-300 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-[#0EA5A4] shrink-0 mt-0.5" />
          <span>
            Signing out clears your active session cookie and returns you to the sign-in screen.
          </span>
        </div>

        <div className="space-y-2 pt-1">
          <button
            onClick={onConfirmLogout}
            className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Confirm Sign Out</span>
          </button>

          <button
            onClick={onClose}
            className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-[#64748B] hover:text-[#1E293B] dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
          >
            Stay Signed In
          </button>
        </div>
      </div>
    </div>
  );
};
