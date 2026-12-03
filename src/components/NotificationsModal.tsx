import React from 'react';
import { X, Bell, CheckCircle2, Clock, Sparkles, Check } from 'lucide-react';
import type { NotificationItem } from '../types';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  onMarkAllAsRead: () => void;
  onSelectNotification?: (item: NotificationItem) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAllAsRead,
  onSelectNotification,
}) => {
  if (!isOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="relative w-full max-w-md bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden p-6 text-left max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0] dark:border-slate-800 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center text-[#4F46E5] dark:text-indigo-400">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1E293B] dark:text-white flex items-center gap-2">
                Notifications
                {unreadCount > 0 && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-semibold">
                    {unreadCount} new
                  </span>
                )}
              </h3>
              <p className="text-xs text-[#64748B] dark:text-slate-400">
                Application status updates and AI recommendations
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-[#64748B] hover:text-[#1E293B] dark:hover:text-white hover:bg-[#F8FAFC] dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {notifications.length > 0 ? (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => onSelectNotification && onSelectNotification(n)}
                className={`p-3.5 rounded-xl border transition-all text-xs cursor-pointer ${
                  n.read
                    ? 'bg-[#F8FAFC] dark:bg-slate-900 border-[#E2E8F0] dark:border-slate-800 text-[#64748B] dark:text-slate-300'
                    : 'bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-800 text-[#1E293B] dark:text-white font-medium'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 font-bold text-[#1E293B] dark:text-white">
                    {n.type === 'application' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    ) : n.type === 'recommendation' ? (
                      <Sparkles className="w-3.5 h-3.5 text-[#4F46E5] dark:text-indigo-400 shrink-0" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-[#0EA5A4] shrink-0" />
                    )}
                    <span>{n.title}</span>
                  </div>
                  <span className="text-[10px] text-[#64748B] font-mono shrink-0">{n.timestamp}</span>
                </div>
                <p className="text-[#64748B] dark:text-slate-400 leading-relaxed text-[11px] pl-5">
                  {n.message}
                </p>
              </div>
            ))
          ) : (
            <div className="py-12 text-center text-[#64748B] text-xs">
              <p>No notifications at this time.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 mt-3 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-xs">
          {unreadCount > 0 ? (
            <button
              onClick={onMarkAllAsRead}
              className="text-[#4F46E5] dark:text-indigo-400 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Mark all as read</span>
            </button>
          ) : (
            <span className="text-[#64748B] text-[11px]">All caught up</span>
          )}

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[#1E293B] dark:text-white font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
