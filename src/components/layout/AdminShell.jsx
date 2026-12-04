import React, { useEffect, useState } from 'react';
import {
  Users,
  Dumbbell,
  UtensilsCrossed,
  Settings,
  Menu,
  X,
  LogOut,
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  Tablet,
  Share,
  PlusSquare,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { isAdminDeviceMode, setAdminDeviceMode } from '../../lib/onboarding';
import {
  GlassBadge,
  GlassButton,
  GlassIconPill,
  GlassModal,
} from '../ui/GlassPrimitives';

const NAV_ITEMS = [
  { id: 'members', label: 'المشتركون والطلبات', Icon: Users },
  { id: 'library', label: 'مكتبة التمارين', Icon: Dumbbell },
  { id: 'nutrition', label: 'الأنظمة والمكملات', Icon: UtensilsCrossed },
  { id: 'settings', label: 'الإعدادات', Icon: Settings },
];

function detectIsIosOrIpad() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function detectIsStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator.standalone === true
  );
}

export default function AdminShell({
  activeModule,
  onSelectModule,
  pendingCount = 0,
  children,
}) {
  const { signOut } = useAuth();
  const { toast } = useToast();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [ipadModalOpen, setIpadModalOpen] = useState(false);
  const [adminDevice, setAdminDevice] = useState(() => isAdminDeviceMode());

  const isIosOrIpad = detectIsIosOrIpad();
  const isStandalone = detectIsStandalone();

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
    };
  }, []);

  const handleSelect = (id) => {
    onSelectModule(id);
    setMobileDrawerOpen(false);
  };

  const handleToggleFullscreenOrIpadGuide = async () => {
    // On iPad/iOS browsers, Fullscreen API is blocked by Apple — open standalone PWA guide!
    if (isIosOrIpad) {
      if (isStandalone) {
        setCollapsed((c) => !c);
        toast.info(
          collapsed
            ? 'تم إظهار القائمة الجانبية'
            : 'تم تفعيل وضع التركيز بملء الشاشة'
        );
      } else {
        setIpadModalOpen(true);
      }
      return;
    }

    // On Desktop / Android Chrome / Edge: use real Fullscreen API
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
          setCollapsed(true);
        } else {
          setIpadModalOpen(true);
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      setIpadModalOpen(true);
    }
  };

  const handleToggleAdminDevice = () => {
    const next = !adminDevice;
    setAdminDevice(next);
    setAdminDeviceMode(next);
    toast.success(
      next
        ? 'تم تفعيل «وضع جهاز الإدارة» — سيفتح هذا الآيباد مباشرةً على بوابة الكابتن'
        : 'تم إيقاف وضع جهاز الإدارة'
    );
  };

  const renderSidebarContent = (isCollapsed = false) => (
    <div className="flex flex-col h-full">
      {/* Brand Header */}
      <div className="p-4 flex items-center justify-between gap-2 border-b border-white/[0.08]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl p-0.5 glass-icon-pill border-[#DFF77B]/35 overflow-hidden shrink-0">
            <img
              src="/logo.png"
              alt="G12 Admin"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="text-base font-bold text-[#F4F4F5] truncate">
                إدارة G12
              </p>
              <p className="text-[11px] text-[#DFF77B] truncate">
                لوحة تحكم الكابتن
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden md:flex w-9 h-9 rounded-xl glass-icon-pill items-center justify-center text-zinc-400 hover:text-white transition-colors shrink-0"
          title={isCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
          aria-label={isCollapsed ? 'توسيع القائمة' : 'طي القائمة'}
        >
          {isCollapsed ? (
            <PanelRightOpen className="w-4 h-4" />
          ) : (
            <PanelRightClose className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="md:hidden w-9 h-9 rounded-xl glass-icon-pill flex items-center justify-center text-zinc-400 hover:text-white"
          aria-label="إغلاق القائمة"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Modules */}
      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeModule === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelect(id)}
              title={isCollapsed ? label : undefined}
              className={`w-full min-h-[48px] flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-all duration-200 ${
                isActive
                  ? 'bg-[#DFF77B]/14 border border-[#DFF77B]/35 text-[#DFF77B]'
                  : 'border border-transparent text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.05]'
              } ${isCollapsed ? 'justify-center' : 'justify-between'}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <GlassIconPill
                  active={isActive}
                  className="w-9 h-9 rounded-xl"
                >
                  <Icon className="w-4 h-4" />
                </GlassIconPill>
                {!isCollapsed && (
                  <span className="text-sm font-semibold truncate">{label}</span>
                )}
              </div>

              {id === 'members' && pendingCount > 0 && !isCollapsed && (
                <GlassBadge
                  variant="lime"
                  className="tabular-nums font-bold px-2 py-0.5 text-[11px]"
                >
                  {pendingCount}
                </GlassBadge>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer: Fullscreen / iPad Standalone + Sign Out (No admin email, no member preview link) */}
      <div className="p-3 border-t border-white/[0.08] space-y-1.5">
        <GlassButton
          variant="glass"
          size="md"
          onClick={handleToggleFullscreenOrIpadGuide}
          className="w-full text-[#D4D4D8] border-white/10"
          title={
            isIosOrIpad
              ? isStandalone
                ? 'توسيع مساحة العمل'
                : 'ملء الشاشة على الآيباد'
              : isFullscreen
              ? 'إنهاء ملء الشاشة'
              : 'وضع ملء الشاشة'
          }
        >
          {isIosOrIpad && !isStandalone ? (
            <Tablet className="w-4 h-4 text-[#DFF77B] shrink-0" />
          ) : isFullscreen ? (
            <Minimize2 className="w-4 h-4 text-[#DFF77B] shrink-0" />
          ) : (
            <Maximize2 className="w-4 h-4 text-[#DFF77B] shrink-0" />
          )}
          {!isCollapsed && (
            <span>
              {isIosOrIpad && !isStandalone
                ? 'ملء الشاشة (آيباد)'
                : isFullscreen
                ? 'إنهاء ملء الشاشة'
                : 'ملء الشاشة'}
            </span>
          )}
        </GlassButton>

        <GlassButton
          variant="ghost"
          size="md"
          onClick={signOut}
          className="w-full text-[#FCA5A5] hover:bg-[#EF4444]/10 hover:text-[#FCA5A5]"
          title="تسجيل الخروج"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCollapsed && <span>تسجيل الخروج</span>}
        </GlassButton>
      </div>
    </div>
  );

  const activeNavMeta =
    NAV_ITEMS.find((item) => item.id === activeModule) || NAV_ITEMS[0];

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row">
      <aside
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-[100dvh] glass-nav border-y-0 border-r-0 rounded-none transition-all duration-200 z-30 ${
          collapsed ? 'w-[86px]' : 'w-64 lg:w-72'
        }`}
      >
        {renderSidebarContent(collapsed)}
      </aside>

      <header className="md:hidden sticky top-0 z-40 safe-pt px-4 pb-3">
        <div className="glass-nav rounded-3xl px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="w-10 h-10 rounded-2xl glass-icon-pill flex items-center justify-center text-[#F4F4F5]"
              aria-label="فتح القائمة"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#F4F4F5] truncate">
                {activeNavMeta.label}
              </p>
              <p className="text-[11px] text-[#DFF77B]">لوحة إدارة G12</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleFullscreenOrIpadGuide}
              className="w-9 h-9 rounded-xl glass-icon-pill flex items-center justify-center text-[#DFF77B]"
              aria-label="وضع ملء الشاشة"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>

            {pendingCount > 0 && (
              <button
                type="button"
                onClick={() => handleSelect('members')}
                className="shrink-0"
              >
                <GlassBadge variant="lime" className="tabular-nums font-bold">
                  {pendingCount} طلب جديد
                </GlassBadge>
              </button>
            )}
          </div>
        </div>
      </header>

      {mobileDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <div className="w-72 max-w-[85vw] h-full glass-elevated rounded-l-3xl animate-fade-in">
            {renderSidebarContent(false)}
          </div>
        </div>
      )}

      <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-7 pb-10">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>

      {/* iPad Fullscreen Standalone PWA Guide Modal */}
      <GlassModal
        open={ipadModalOpen}
        onClose={() => setIpadModalOpen(false)}
        title="تشغيل لوحة الإدارة بملء الشاشة على الآيباد"
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#D4D4D8] leading-relaxed">
            على نظام <strong className="text-white">iPadOS</strong>، لإخفاء شريط
            المتصفح العلوي والتبويبات بالكامل وجعل لوحة G12 تعمل كتطبيق آيباد
            مستقل بملء الشاشة 100%، ثبّتها من متصفح{' '}
            <strong className="text-[#DFF77B]">Safari</strong> (وليس Chrome):
          </p>

          <ol className="space-y-2.5 text-xs text-[#E4E4E7]">
            <li className="flex items-start gap-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
              <span className="w-6 h-6 rounded-lg bg-[#DFF77B]/20 text-[#DFF77B] font-bold flex items-center justify-center shrink-0 tabular-nums">
                1
              </span>
              <span>
                افتح رابط لوحة الإدارة في متصفح <strong>Safari</strong> على
                الآيباد وسجّل دخولك كأدمن.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
              <span className="w-6 h-6 rounded-lg bg-[#DFF77B]/20 text-[#DFF77B] font-bold flex items-center justify-center shrink-0 tabular-nums">
                2
              </span>
              <span className="flex items-center gap-1.5 flex-wrap">
                اضغط زر المشاركة <Share className="w-3.5 h-3.5 text-[#7CC4E8]" />{' '}
                أعلى شاشة Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] p-3">
              <span className="w-6 h-6 rounded-lg bg-[#DFF77B]/20 text-[#DFF77B] font-bold flex items-center justify-center shrink-0 tabular-nums">
                3
              </span>
              <span className="flex items-center gap-1.5 flex-wrap">
                اختر <strong>إضافة إلى الشاشة الرئيسية</strong>{' '}
                <PlusSquare className="w-3.5 h-3.5 text-[#DFF77B]" /> ثم افتح
                الأيقونة من الشاشة الرئيسية — ستعمل بدون أي شريط متصفح!
              </span>
            </li>
          </ol>

          <div className="rounded-2xl bg-[#3981A8]/12 border border-[#3981A8]/30 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#F4F4F5]">
                وضع جهاز الإدارة (موصى به للآيباد)
              </p>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5 leading-snug">
                يضمن عودة الأيقونة المثبّتة مباشرة إلى دخول الكابتن حتى بعد تسجيل
                الخروج
              </p>
            </div>
            <GlassButton
              variant={adminDevice ? 'primary' : 'glass'}
              size="sm"
              onClick={handleToggleAdminDevice}
              className="shrink-0"
            >
              {adminDevice ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>مفعّل</span>
                </>
              ) : (
                <span>تفعيل</span>
              )}
            </GlassButton>
          </div>

          <GlassButton
            variant="primary"
            size="md"
            onClick={() => setIpadModalOpen(false)}
            className="w-full"
          >
            فهمت، إغلاق
          </GlassButton>
        </div>
      </GlassModal>
    </div>
  );
}
