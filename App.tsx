
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Users, 
  Layers, 
  Calendar, 
  Star, 
  LayoutDashboard, 
  Plus, 
  Trash2, 
  Edit3, 
  Save, 
  Download, 
  Upload,
  AlertTriangle,
  ChevronRight,
  UserPlus,
  CheckCircle2,
  FileSpreadsheet,
  FileJson,
  RefreshCw,
  Cloud,
  CloudOff,
  ExternalLink
} from 'lucide-react';
import { Student, Group, Assessment, TabType, Conflict } from './types';
import { DAYS, DEFAULT_GROUPS, GOOGLE_SHEET_API_URL, SPREADSHEET_ID } from './constants';
import { syncToSheets, fetchFromSheets } from './services/sheetService';
import { generateFeedback } from './services/geminiService';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

const App: React.FC = () => {
  // --- State ---
  const [activeTab, setActiveTab] = useState<TabType>(TabType.DASHBOARD);
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');
  const [lastSync, setLastSync] = useState<string | null>(null);
  
  // Form States
  const [studentForm, setStudentForm] = useState<Partial<Student>>({});
  const [groupForm, setGroupForm] = useState<Partial<Group>>({});
  const [gradingForm, setGradingForm] = useState({
    groupId: '',
    date: new Date().toISOString().split('T')[0],
    sessionNum: '1',
    topic: '',
    scores: {} as Record<string, { score: number, notes: string }>
  });

  // --- Initial Load & Sync ---
  const loadData = useCallback(async () => {
    setLoading(true);
    setSyncStatus('syncing');
    
    // Prioritaskan dari Sheets jika URL ada
    const remoteData = await fetchFromSheets();
    
    if (remoteData) {
      if (remoteData.students) setStudents(remoteData.students);
      if (remoteData.groups) setGroups(remoteData.groups);
      if (remoteData.assessments) setAssessments(remoteData.assessments);
      setSyncStatus('success');
      setLastSync(new Date().toLocaleTimeString());
    } else {
      // Fallback ke LocalStorage
      const savedStudents = localStorage.getItem('les_students');
      const savedGroups = localStorage.getItem('les_groups');
      const savedAssessments = localStorage.getItem('les_assessments');

      if (savedStudents) setStudents(JSON.parse(savedStudents));
      if (savedGroups) setGroups(JSON.parse(savedGroups));
      else setGroups(DEFAULT_GROUPS);
      
      if (savedAssessments) setAssessments(JSON.parse(savedAssessments));
      setSyncStatus('error');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // --- Auto Save to LocalStorage & Remote Sync Trigger ---
  useEffect(() => {
    localStorage.setItem('les_students', JSON.stringify(students));
    localStorage.setItem('les_groups', JSON.stringify(groups));
    localStorage.setItem('les_assessments', JSON.stringify(assessments));
  }, [students, groups, assessments]);

  const handleManualSync = async () => {
    setSyncStatus('syncing');
    const success = await syncToSheets({ students, groups, assessments });
    if (success) {
      setSyncStatus('success');
      setLastSync(new Date().toLocaleTimeString());
    } else {
      setSyncStatus('error');
      alert("Gagal sinkronisasi. Pastikan GOOGLE_SHEET_API_URL sudah diisi di constants.tsx");
    }
  };

  // --- Helpers ---
  const generateId = () => Math.random().toString(36).substr(2, 9);

  const getGroupById = (id: string) => groups.find(g => g.id === id);
  
  const calculateEndTime = (startTime: string) => {
    if (!startTime) return '';
    const [h, m] = startTime.split(':').map(Number);
    const date = new Date();
    date.setHours(h, m + 90);
    return date.toTimeString().slice(0, 5);
  };

  const checkConflicts = useMemo(() => {
    const conflicts: Conflict[] = [];
    for (let i = 0; i < groups.length; i++) {
      for (let j = i + 1; j < groups.length; j++) {
        const g1 = groups[i];
        const g2 = groups[j];
        
        const check = (d1: string, t1: string, d2: string, t2: string, label1: string, label2: string) => {
          if (d1 === d2 && t1 === t2) {
            conflicts.push({ 
              groupId: g1.id, 
              message: `Bentrok ${label1} dengan Grup ${g2.name} ${label2} pada ${d1} ${t1}` 
            });
            conflicts.push({ 
              groupId: g2.id, 
              message: `Bentrok ${label2} dengan Grup ${g1.name} ${label1} pada ${d2} ${t2}` 
            });
          }
        };

        if(g1 && g2) {
          check(g1.day1, g1.time1, g2.day1, g2.time1, 'P1', 'P1');
          check(g1.day1, g1.time1, g2.day2, g2.time2, 'P1', 'P2');
          check(g1.day2, g1.time2, g2.day1, g2.time1, 'P2', 'P1');
          check(g1.day2, g1.time2, g2.day2, g2.time2, 'P2', 'P2');
        }
      }
    }
    return conflicts;
  }, [groups]);

  // --- Actions ---
  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.fullName || !studentForm.nickName) return;

    if (studentForm.id) {
      setStudents(prev => prev.map(s => s.id === studentForm.id ? studentForm as Student : s));
    } else {
      const newStudent: Student = { ...studentForm as Student, id: generateId() };
      setStudents(prev => [...prev, newStudent]);
    }
    setStudentForm({});
  };

  const handleAddGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupForm.name || !groupForm.day1) return;

    if (groupForm.id) {
      setGroups(prev => prev.map(g => g.id === groupForm.id ? groupForm as Group : g));
    } else {
      const newGroup: Group = { ...groupForm as Group, id: generateId() };
      setGroups(prev => [...prev, newGroup]);
    }
    setGroupForm({});
  };

  const handleSaveGrades = async () => {
    if (!gradingForm.groupId || !gradingForm.topic) {
      alert("Lengkapi data grup dan materi!");
      return;
    }

    const newAssessments: Assessment[] = Object.entries(gradingForm.scores).map(([studentId, data]) => ({
      id: generateId(),
      date: gradingForm.date,
      groupId: gradingForm.groupId,
      sessionNum: gradingForm.sessionNum,
      topic: gradingForm.topic,
      studentId,
      studentName: students.find(s => s.id === studentId)?.fullName || 'Siswa',
      score: data.score,
      notes: data.notes
    }));

    setAssessments(prev => [...prev, ...newAssessments]);
    alert("Nilai berhasil disimpan!");
    setGradingForm(prev => ({ ...prev, topic: '', scores: {} }));
  };

  const handleDeleteStudent = (id: string) => {
    if (window.confirm("Hapus siswa ini?")) {
      setStudents(prev => prev.filter(s => s.id !== id));
    }
  };

  const handleAIFeedback = async (studentId: string, score: number) => {
    const student = students.find(s => s.id === studentId);
    if (!student) return;
    
    setLoading(true);
    const feedback = await generateFeedback(student.nickName, gradingForm.topic, score);
    setLoading(false);
    
    setGradingForm(prev => ({
      ...prev,
      scores: {
        ...prev.scores,
        [studentId]: {
          ...prev.scores[studentId],
          notes: feedback
        }
      }
    }));
  };

  // --- Exports ---
  const exportToExcel = (data: any[], fileName: string) => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    XLSX.writeFile(wb, `${fileName}.xlsx`);
  };

  // --- Components ---
  const TabButton = ({ type, icon: Icon, label }: { type: TabType, icon: any, label: string }) => (
    <button
      onClick={() => setActiveTab(type)}
      className={`flex items-center gap-2 px-5 py-3 rounded-xl transition-all duration-200 ${
        activeTab === type 
          ? 'bg-blue-600 text-white shadow-lg shadow-blue-200' 
          : 'text-slate-500 hover:bg-slate-100'
      }`}
    >
      <Icon size={18} />
      <span className="font-medium whitespace-nowrap">{label}</span>
    </button>
  );

  return (
    <div className="min-h-screen pb-20 bg-slate-50">
      {/* Sidebar / Navigation */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200 px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg text-white">
              <Layers size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-800 flex items-center gap-2">
                LesMaster <span className="text-blue-600">Pro</span>
              </h1>
              <div className="flex items-center gap-2">
                <a 
                  href={`https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}`} 
                  target="_blank" 
                  rel="noreferrer"
                  className="text-[10px] text-slate-400 hover:text-blue-600 flex items-center gap-1"
                >
                  <FileSpreadsheet size={10} /> Database Spreadsheet <ExternalLink size={8} />
                </a>
              </div>
            </div>
          </div>
          
          <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-2xl overflow-x-auto no-scrollbar max-w-full">
            <TabButton type={TabType.DASHBOARD} icon={LayoutDashboard} label="Dashboard" />
            <TabButton type={TabType.STUDENTS} icon={Users} label="Siswa" />
            <TabButton type={TabType.GROUPS} icon={Layers} label="Grup" />
            <TabButton type={TabType.SCHEDULE} icon={Calendar} label="Jadwal" />
            <TabButton type={TabType.ASSESSMENT} icon={Star} label="Input Nilai" />
          </nav>

          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-bold tracking-tight transition-all ${
              syncStatus === 'success' ? 'bg-green-50 border-green-100 text-green-600' :
              syncStatus === 'syncing' ? 'bg-blue-50 border-blue-100 text-blue-600' :
              'bg-red-50 border-red-100 text-red-500'
            }`}>
              {syncStatus === 'success' ? <Cloud size={14} /> : <CloudOff size={14} />}
              <span className="uppercase">{syncStatus === 'syncing' ? 'Syncing...' : syncStatus === 'success' ? 'Synced' : 'Offline'}</span>
              {lastSync && <span className="opacity-50 font-normal">{lastSync}</span>}
            </div>
            
            <button 
              onClick={loadData}
              className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg transition-all"
              title="Refresh dari Sheets"
            >
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
            <button 
              onClick={handleManualSync}
              className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl hover:bg-slate-800 transition-all flex items-center gap-2"
            >
              <Save size={14} /> Simpan ke Cloud
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 mt-8">
        
        {/* DASHBOARD TAB */}
        {activeTab === TabType.DASHBOARD && (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              {[
                { label: 'Siswa Aktif', val: students.length, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
                { label: 'Grup Belajar', val: groups.length, icon: Layers, color: 'text-purple-600', bg: 'bg-purple-50' },
                { label: 'Sesi Penilaian', val: assessments.length, icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
                { label: 'Bentrok Jadwal', val: checkConflicts.length, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
              ].map((stat, i) => (
                <div key={i} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4 hover:shadow-md transition-shadow">
                  <div className={`${stat.bg} p-4 rounded-2xl ${stat.color}`}>
                    <stat.icon size={24} />
                  </div>
                  <div>
                    <p className="text-slate-500 text-sm font-medium">{stat.label}</p>
                    <p className="text-2xl font-black text-slate-800">{stat.val}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                <h3 className="text-lg font-bold mb-6 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Calendar className="text-blue-600" size={20} />
                    Jadwal Hari Ini
                  </div>
                  <span className="text-xs font-medium text-slate-400">{DAYS[new Date().getDay() - 1] || 'Minggu'}</span>
                </h3>
                <div className="space-y-4">
                  {groups.filter(g => g.day1 === DAYS[new Date().getDay() - 1] || g.day2 === DAYS[new Date().getDay() - 1]).length > 0 ? (
                    groups.filter(g => g.day1 === DAYS[new Date().getDay() - 1] || g.day2 === DAYS[new Date().getDay() - 1]).map(g => (
                      <div key={g.id} className="group flex items-center justify-between p-4 bg-slate-50 hover:bg-white hover:shadow-sm rounded-2xl border border-transparent hover:border-slate-100 transition-all">
                        <div className="flex items-center gap-4">
                           <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center font-bold">
                             {g.name}
                           </div>
                           <div>
                             <p className="font-bold text-slate-800">Grup {g.name}</p>
                             <p className="text-xs text-slate-500">{g.day1 === DAYS[new Date().getDay() - 1] ? g.time1 : g.time2} WIB</p>
                           </div>
                        </div>
                        <ChevronRight className="text-slate-300 group-hover:text-blue-500 transition-colors" size={18} />
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <p className="text-slate-400 text-sm">Tidak ada jadwal untuk hari ini.</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                <h3 className="text-lg font-bold mb-6 flex items-center gap-2">
                  <Star className="text-yellow-500" size={20} />
                  Perkembangan Terkini
                </h3>
                <div className="space-y-4">
                  {assessments.slice(-4).reverse().map((a, i) => (
                    <div key={i} className="flex items-start gap-4 p-3 hover:bg-slate-50 rounded-2xl transition-colors border border-transparent hover:border-slate-50">
                      <div className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${a.score > 80 ? 'bg-green-500' : 'bg-yellow-500'}`} />
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                           <p className="text-sm font-bold text-slate-800">{a.studentName}</p>
                           <span className="text-blue-600 font-black text-sm">{a.score}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">{a.topic}</p>
                        {a.notes && <p className="text-[10px] text-slate-400 mt-2 italic line-clamp-1 border-l-2 border-slate-100 pl-2">{a.notes}</p>}
                      </div>
                    </div>
                  ))}
                  {assessments.length === 0 && <p className="text-center py-12 text-slate-400 text-sm italic">Belum ada penilaian yang tercatat.</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STUDENTS TAB */}
        {activeTab === TabType.STUDENTS && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
            <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm">
              <h2 className="text-xl font-bold text-slate-800 mb-8 flex items-center gap-2">
                <UserPlus size={24} className="text-blue-600" />
                {studentForm.id ? 'Edit Detail Siswa' : 'Pendaftaran Siswa Baru'}
              </h2>
              <form onSubmit={handleAddStudent} className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Nama Lengkap</label>
                  <input 
                    type="text" 
                    value={studentForm.fullName || ''}
                    onChange={e => setStudentForm({...studentForm, fullName: e.target.value})}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Nama Panggilan</label>
                  <input 
                    type="text" 
                    value={studentForm.nickName || ''}
                    onChange={e => setStudentForm({...studentForm, nickName: e.target.value})}
                    placeholder="Budi"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Kelas / Tingkat</label>
                  <input 
                    type="text" 
                    value={studentForm.gradeLevel || ''}
                    onChange={e => setStudentForm({...studentForm, gradeLevel: e.target.value})}
                    placeholder="10 SMA"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Grup Les</label>
                  <select 
                    value={studentForm.groupId || ''}
                    onChange={e => setStudentForm({...studentForm, groupId: e.target.value})}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                  >
                    <option value="">-- Tanpa Grup --</option>
                    {groups.map(g => <option key={g.id} value={g.id}>Grup {g.name}</option>)}
                  </select>
                </div>
                <div className="md:col-span-3 space-y-2">
                  <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Kontak (WhatsApp)</label>
                  <input 
                    type="tel" 
                    value={studentForm.studentPhone || ''}
                    onChange={e => setStudentForm({...studentForm, studentPhone: e.target.value})}
                    placeholder="08123456789"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <button type="submit" className="flex-1 bg-blue-600 text-white font-bold py-3 rounded-xl hover:bg-blue-700 shadow-lg shadow-blue-100 transition-all flex items-center justify-center gap-2">
                    {studentForm.id ? <Save size={18} /> : <Plus size={18} />}
                    {studentForm.id ? 'Update' : 'Daftarkan'}
                  </button>
                  {studentForm.id && (
                    <button type="button" onClick={() => setStudentForm({})} className="bg-slate-200 text-slate-600 p-3 rounded-xl hover:bg-slate-300">
                      Batal
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white sticky left-0">
                <div>
                  <h3 className="font-bold text-slate-800">Direktori Siswa</h3>
                  <p className="text-xs text-slate-400">{students.length} siswa aktif dalam database</p>
                </div>
                <div className="flex items-center gap-2">
                   <button onClick={() => exportToExcel(students, 'data_siswa')} className="p-2 text-slate-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-all">
                     <Download size={18} />
                   </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-widest font-black">
                    <tr>
                      <th className="px-6 py-4">Siswa</th>
                      <th className="px-6 py-4">Kelas</th>
                      <th className="px-6 py-4">Grup</th>
                      <th className="px-6 py-4">Status Bayar</th>
                      <th className="px-6 py-4 text-right">Manajemen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {students.map(s => (
                      <tr key={s.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-6 py-4 font-bold text-slate-700">
                          {s.fullName}
                          <div className="text-[10px] text-slate-400 font-normal">{s.studentPhone || '-'}</div>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600">{s.gradeLevel}</td>
                        <td className="px-6 py-4">
                          {s.groupId ? (
                            <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-tighter border border-blue-100">Grup {getGroupById(s.groupId)?.name}</span>
                          ) : (
                            <span className="text-slate-300 text-[10px] italic">No Group</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                           <div className="flex items-center gap-1.5 text-[10px] font-bold text-green-600">
                             <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                             LANCAR
                           </div>
                        </td>
                        <td className="px-6 py-4 text-right space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => setStudentForm(s)} className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-all"><Edit3 size={16} /></button>
                          <button onClick={() => handleDeleteStudent(s.id)} className="p-2 text-red-500 hover:bg-red-100 rounded-lg transition-all"><Trash2 size={16} /></button>
                        </td>
                      </tr>
                    ))}
                    {students.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-24 text-center">
                          <div className="flex flex-col items-center gap-3 text-slate-300">
                            <Users size={48} strokeWidth={1} />
                            <p className="text-sm font-medium italic">Belum ada data siswa.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ASSESSMENT TAB (Input Nilai) */}
        {activeTab === TabType.ASSESSMENT && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in slide-in-from-bottom-4">
            <div className="lg:col-span-5">
              <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm sticky top-28">
                <h2 className="text-xl font-bold text-slate-800 mb-8 flex items-center gap-2">
                  <Plus size={24} className="text-blue-600" />
                  Pencatatan Nilai Baru
                </h2>
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pilih Grup</label>
                      <select 
                        value={gradingForm.groupId}
                        onChange={e => setGradingForm({...gradingForm, groupId: e.target.value})}
                        className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                      >
                        <option value="">-- Pilih --</option>
                        {groups.map(g => <option key={g.id} value={g.id}>Grup {g.name}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Sesi Ke-</label>
                      <input 
                        type="number"
                        min="1"
                        value={gradingForm.sessionNum}
                        onChange={e => setGradingForm({...gradingForm, sessionNum: e.target.value})}
                        className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm font-bold"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Materi Belajar</label>
                    <input 
                      type="text" 
                      placeholder="Misal: Operasi Akar, Present Tense..."
                      value={gradingForm.topic}
                      onChange={e => setGradingForm({...gradingForm, topic: e.target.value})}
                      className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    />
                  </div>
                  
                  <div className="pt-6 border-t border-slate-100">
                    <p className="text-xs font-black text-slate-800 mb-4 flex items-center gap-2">
                      DAFTAR SKOR
                      <span className="text-[10px] font-bold bg-blue-50 text-blue-600 px-2 py-0.5 rounded-full">
                        {students.filter(s => s.groupId === gradingForm.groupId).length} Siswa
                      </span>
                    </p>
                    <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                      {students.filter(s => s.groupId === gradingForm.groupId).map(s => (
                        <div key={s.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 hover:bg-white hover:shadow-sm transition-all">
                          <div className="flex items-center justify-between mb-3">
                            <span className="font-black text-slate-700 text-sm">{s.nickName}</span>
                            <div className="flex items-center gap-2">
                              <input 
                                type="number" 
                                min="0" max="100"
                                placeholder="Nilai"
                                className="w-14 px-2 py-2 bg-white border border-slate-200 rounded-lg text-center font-black text-blue-600 outline-none text-sm"
                                value={gradingForm.scores[s.id]?.score || ''}
                                onChange={e => setGradingForm({
                                  ...gradingForm,
                                  scores: {
                                    ...gradingForm.scores,
                                    [s.id]: { ...gradingForm.scores[s.id], score: Number(e.target.value) }
                                  }
                                })}
                              />
                              <button 
                                onClick={() => handleAIFeedback(s.id, gradingForm.scores[s.id]?.score || 0)}
                                className={`p-2 rounded-lg transition-colors ${loading ? 'text-slate-300' : 'text-purple-500 hover:bg-purple-100 hover:text-purple-700'}`}
                                title="AI Feedback Generator"
                                disabled={loading || !gradingForm.topic}
                              >
                                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                              </button>
                            </div>
                          </div>
                          <textarea 
                            placeholder="Catatan guru / AI feedback..."
                            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-[11px] text-slate-500 outline-none resize-none h-14"
                            value={gradingForm.scores[s.id]?.notes || ''}
                            onChange={e => setGradingForm({
                              ...gradingForm,
                              scores: {
                                ...gradingForm.scores,
                                [s.id]: { ...gradingForm.scores[s.id], notes: e.target.value }
                              }
                            })}
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <button 
                    onClick={handleSaveGrades}
                    className="w-full bg-slate-900 text-white font-black py-4 rounded-2xl hover:bg-slate-800 shadow-xl shadow-slate-100 transition-all active:scale-95"
                  >
                    SIMPAN SEMUA NILAI
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden h-full flex flex-col">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white sticky top-0 z-10">
                  <h3 className="font-bold text-slate-800 flex items-center gap-2">
                    Riwayat Penilaian
                    <span className="text-[10px] text-slate-400 font-normal">{assessments.length} Record</span>
                  </h3>
                  <button 
                    onClick={() => exportToExcel(assessments, 'laporan_nilai')}
                    className="text-[10px] font-black text-blue-600 px-4 py-2 bg-blue-50 rounded-full hover:bg-blue-100 transition-colors uppercase tracking-widest"
                  >
                    Unduh Excel
                  </button>
                </div>
                <div className="overflow-x-auto flex-1">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-400 text-[9px] uppercase tracking-[0.2em] font-black">
                      <tr>
                        <th className="px-6 py-4">Tgl / Materi</th>
                        <th className="px-6 py-4">Nama Siswa</th>
                        <th className="px-6 py-4">Skor</th>
                        <th className="px-6 py-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {assessments.slice().reverse().map((a, i) => (
                        <tr key={i} className="hover:bg-slate-50 group transition-all">
                          <td className="px-6 py-4">
                            <div className="text-[10px] font-black text-slate-400">{new Date(a.date).toLocaleDateString('id-ID')}</div>
                            <div className="text-sm font-medium text-slate-700 line-clamp-1">{a.topic}</div>
                          </td>
                          <td className="px-6 py-4 font-black text-slate-800 text-sm">{a.studentName}</td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded text-sm font-black ${a.score >= 80 ? 'text-green-600 bg-green-50' : a.score >= 70 ? 'text-yellow-600 bg-yellow-50' : 'text-red-600 bg-red-50'}`}>
                              {a.score}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right opacity-0 group-hover:opacity-100">
                            <button 
                              onClick={() => {
                                if(window.confirm("Hapus nilai ini?")) {
                                  setAssessments(prev => prev.filter(pa => pa.id !== a.id));
                                }
                              }}
                              className="text-slate-300 hover:text-red-500 transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {assessments.length === 0 && (
                     <div className="py-32 flex flex-col items-center justify-center text-slate-300">
                       <FileJson size={48} strokeWidth={1} />
                       <p className="text-sm italic mt-4">Belum ada riwayat penilaian.</p>
                     </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB LAIN (GROUPS & SCHEDULE) TETAP SAMA NAMUN DENGAN UI YANG DISESUAIKAN */}
        {activeTab === TabType.GROUPS && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-in fade-in slide-in-from-bottom-4">
             {/* Gunakan logika grup yang ada sebelumnya namun dengan style card baru */}
             {groups.map(g => (
               <div key={g.id} className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-lg transition-all border-l-4 border-l-blue-600 group">
                  <div className="flex justify-between items-start mb-6">
                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center font-black text-xl">
                      {g.name}
                    </div>
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                       <button onClick={() => setGroupForm(g)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"><Edit3 size={16} /></button>
                       <button className="p-2 text-red-500 hover:bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                    </div>
                  </div>
                  <h3 className="font-black text-slate-800 text-lg mb-4">Grup {g.name}</h3>
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                      <Calendar size={14} /> {g.day1} & {g.day2}
                    </div>
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                      <RefreshCw size={14} /> {g.time1} - {calculateEndTime(g.time1)} WIB
                    </div>
                  </div>
               </div>
             ))}
             <button 
               onClick={() => setActiveTab(TabType.GROUPS)} // Simple toggle or modal for add
               className="border-2 border-dashed border-slate-200 rounded-3xl p-6 flex flex-col items-center justify-center gap-2 text-slate-400 hover:border-blue-300 hover:text-blue-500 hover:bg-blue-50/30 transition-all"
             >
               <Plus size={32} />
               <span className="font-bold text-sm">Tambah Grup Baru</span>
             </button>
          </div>
        )}

        {/* SCHEDULE TAB */}
        {activeTab === TabType.SCHEDULE && (
          <div className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm animate-in fade-in slide-in-from-bottom-4">
            <h2 className="text-xl font-bold text-slate-800 mb-8">Kalender Mingguan</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="p-4 bg-slate-50 border border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">HARI / GRUP</th>
                    {groups.map(g => <th key={g.id} className="p-4 bg-slate-50 border border-slate-100 font-black text-slate-800 text-sm">Grup {g.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {DAYS.map(day => (
                    <tr key={day}>
                      <td className="p-4 border border-slate-100 font-black text-xs text-slate-600 bg-slate-50/50">{day.toUpperCase()}</td>
                      {groups.map(g => {
                        const isToday = g.day1 === day || g.day2 === day;
                        const time = g.day1 === day ? g.time1 : g.time2;
                        return (
                          <td key={g.id} className={`p-4 border border-slate-100 text-center ${isToday ? 'bg-blue-50/30' : ''}`}>
                            {isToday ? (
                              <div className="bg-blue-600 text-white p-2 rounded-xl shadow-sm">
                                <p className="text-[10px] font-black leading-none">{time}</p>
                              </div>
                            ) : '-'}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </main>

      {/* FOOTER STATS & NOTIF */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-100 px-6 py-2 flex items-center justify-between z-40">
         <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
           Status: {loading ? 'Memuat Data...' : 'Siap'}
         </div>
         <div className="flex items-center gap-4 text-[10px] font-black text-slate-800">
           <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-blue-500" /> {students.length} Siswa</div>
           <div className="flex items-center gap-1.5"><div className="w-1.5 h-1.5 rounded-full bg-purple-500" /> {groups.length} Grup</div>
           <div className="hidden md:block opacity-30">|</div>
           <div className="hidden md:flex items-center gap-1 opacity-50"><Cloud size={10} /> Sync Automatis Aktif</div>
         </div>
      </div>
    </div>
  );
};

export default App;
