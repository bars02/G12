import React, { useCallback, useEffect, useState } from 'react';
import { UtensilsCrossed, Pill } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import AdminShell from '../../components/layout/AdminShell';
import MembersManager from './MembersManager';
import MemberDetailWorkspace from './MemberDetailWorkspace';
import ExerciseLibraryManager from './ExerciseLibraryManager';
import DietManager from './DietManager';
import CustomScheduleManager from './CustomScheduleManager';
import AdminSettings from './AdminSettings';

export default function AdminDashboard() {
  const [activeModule, setActiveModule] = useState('members');
  const [nutritionTab, setNutritionTab] = useState('diets'); // 'diets' | 'supplements'
  const [selectedMember, setSelectedMember] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);

  const fetchPendingCount = useCallback(async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, phone, email_confirmed')
      .eq('role', 'member')
      .eq('status', 'pending');

    if (!error && Array.isArray(data)) {
      setPendingCount(
        data.filter(
          (row) =>
            row.email_confirmed !== false &&
            (Boolean((row.full_name || '').trim()) ||
              Boolean((row.phone || '').trim()))
        ).length
      );
      return;
    }

    // Backwards fallback if V3 SQL hasn't added email_confirmed yet
    const { data: fallbackRows, error: fallbackErr } = await supabase
      .from('profiles')
      .select('id, full_name, phone')
      .eq('role', 'member')
      .eq('status', 'pending');

    if (!fallbackErr && Array.isArray(fallbackRows)) {
      setPendingCount(
        fallbackRows.filter(
          (row) =>
            Boolean((row.full_name || '').trim()) ||
            Boolean((row.phone || '').trim())
        ).length
      );
    }
  }, []);

  useEffect(() => {
    fetchPendingCount();
  }, [fetchPendingCount]);

  const handleSelectModule = (moduleId) => {
    setActiveModule(moduleId);
    setSelectedMember(null);
    if (moduleId === 'members') {
      fetchPendingCount();
    }
  };

  return (
    <AdminShell
      activeModule={activeModule}
      onSelectModule={handleSelectModule}
      pendingCount={pendingCount}
    >
      {activeModule === 'members' &&
        (selectedMember ? (
          <MemberDetailWorkspace
            key={selectedMember.id}
            member={selectedMember}
            onBack={() => {
              setSelectedMember(null);
              fetchPendingCount();
            }}
            onMemberUpdated={(updated) => {
              setSelectedMember(updated);
              fetchPendingCount();
            }}
          />
        ) : (
          <MembersManager
            onOpenMember={(member) => setSelectedMember(member)}
            onPendingCountChange={(count) => setPendingCount(count)}
          />
        ))}

      {activeModule === 'library' && <ExerciseLibraryManager />}

      {activeModule === 'nutrition' && (
        <div className="space-y-5 animate-fade-in">
          {/* Unified Nutrition Switcher: Diet Templates <-> Supplements Schedule Templates */}
          <div className="glass-card rounded-2xl p-1.5 inline-grid grid-cols-2 gap-1.5 w-full sm:w-auto sm:min-w-[380px]">
            <button
              type="button"
              onClick={() => setNutritionTab('diets')}
              className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                nutritionTab === 'diets'
                  ? 'bg-[#DFF77B] text-[#09090B] shadow-limeglow'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.04]'
              }`}
            >
              <UtensilsCrossed className="w-4 h-4 shrink-0" />
              <span>قوالب الأنظمة الغذائية</span>
            </button>

            <button
              type="button"
              onClick={() => setNutritionTab('supplements')}
              className={`min-h-[46px] px-4 py-2 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                nutritionTab === 'supplements'
                  ? 'bg-[#DFF77B] text-[#09090B] shadow-limeglow'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-white/[0.04]'
              }`}
            >
              <Pill className="w-4 h-4 shrink-0" />
              <span>قوالب جدول المكملات</span>
            </button>
          </div>

          {nutritionTab === 'diets' ? (
            <DietManager />
          ) : (
            <CustomScheduleManager />
          )}
        </div>
      )}

      {activeModule === 'settings' && <AdminSettings />}
    </AdminShell>
  );
}
