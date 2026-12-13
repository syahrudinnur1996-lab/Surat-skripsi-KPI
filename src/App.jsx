import React, { useEffect, useState } from 'react';
import { supabase } from './lib/supabase.js';
import html2pdf from 'html2pdf.js';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { FileText, CheckCircle, Clock, Printer, Download, User, BookOpen, Send, ShieldCheck, ArrowLeft, RefreshCw } from 'lucide-react';

function OfficialLetterhead() {
  return (
    <div className="official-letterhead">
      <img className="official-letterhead-logo" src="/logo-uinka.png" alt="Logo Universitas Islam An-Nadwah" />
      <div className="official-letterhead-text">
        <div className="letterhead-foundation">YAYASAN PENDIDIKAN DAN AMAL SOSIAL AN-NADWAH KUALA TUNGKAL</div>
        <div className="letterhead-university">UNIVERSITAS ISLAM AN-NADWAH KUALA TUNGKAL</div>
        <div>KOPERTAIS WILAYAH XIII JAMBI</div>
        <div>STATUS TERAKREDITASI</div>
        <div className="letterhead-faculty">FAKULTAS HUKUM DAN KOMUNIKASI ISLAM</div>
        <div className="letterhead-study">PROGRAM STUDI KOMUNIKASI DAN PENYIARAN ISLAM</div>
        <div className="letterhead-contact">Alamat: Jl. Kapten Pierre Tendean Telp/Fex. (0742) 22190 Kuala Tungkal – 36513</div>
        <div className="letterhead-contact">Email: official@an-nadwah.ac.id | Web: an-nadwah.ac.id</div>
      </div>
      <div className="letterhead-rule" />
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ loginId: '', email: '', password: '', nama: '', nim: '', ttl: '' });
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [activeTab, setActiveTab] = useState('mahasiswa');
  const [selectedLetterType, setSelectedLetterType] = useState(null);
  const [formData, setFormData] = useState({
    nama: '',
    ttl: '',
    nim: '',
    semester: '6',
    tahunAkademik: '2025/2026',
    judulSkripsi: '',
    judul1: '',
    latarBelakang1: '',
    masalah1_1: '',
    masalah1_2: '',
    masalah1_3: '',
    judul2: '',
    latarBelakang2: '',
    masalah2_1: '',
    masalah2_2: '',
    masalah2_3: '',
    tanggalSurat: '06 Juni 2026',
    namaDosenPembimbing: '',
    nipyDosen: '',
    namaDosenPenguji: '',
    hariSeminar: 'Senin',
    tanggalSeminar: '15 Mei 2026',
    jamSeminar: '09:00 WIB',
    tempatSeminar: 'Ruang Sidang KPI',
    judulDisetujui: ''
  });

  const [submittedLetters, setSubmittedLetters] = useState([]);

  const [generatedInstantLetter, setGeneratedInstantLetter] = useState(null);
  const [selectedApprovalId, setSelectedApprovalId] = useState(null);
  const [approvalForm, setApprovalForm] = useState({ namaDosen: '', nipyDosen: '', catatan: '', alasanPenolakan: '' });

  const mapRequest = (row) => ({
    id: row.id,
    type: row.letter_type,
    title: row.title,
    studentName: row.student_name,
    nim: row.student_nim,
    date: row.created_at?.slice(0, 10),
    status: row.status === 'approved' ? 'Approved' : row.status === 'rejected' ? 'Rejected' : row.status === 'issued' ? 'Issued' : 'Pending',
    dosen: row.assigned_dosen || '-',
    nipyDosen: row.assigned_nipy || '',
    catatanAdmin: row.admin_note || row.rejection_reason || '',
    data: row.form_data || {},
  });

  const loadRequests = async (currentProfile) => {
    if (!currentProfile) return;
    let query = supabase.from('letter_requests').select('*').order('created_at', { ascending: false });
    if (currentProfile.role !== 'admin') query = query.eq('user_id', currentProfile.id);
    const { data, error } = await query;
    if (error) throw error;
    setSubmittedLetters((data || []).map(mapRequest));
  };

  useEffect(() => {
    let alive = true;
    const initialize = async () => {
      const { data: { session: currentSession } } = await supabase.auth.getSession();
      if (!alive) return;
      setSession(currentSession);
      if (currentSession?.user) {
        const { data: currentProfile, error } = await supabase.from('profiles').select('*').eq('id', currentSession.user.id).single();
        if (!error && alive) {
          setProfile(currentProfile);
          setFormData(prev => ({ ...prev, nama: currentProfile.full_name || '', nim: currentProfile.nim || '', ttl: currentProfile.birth_info || '' }));
          try { await loadRequests(currentProfile); } catch (e) { console.error('Gagal memuat pengajuan:', e); }
        }
      }
      if (alive) setAuthLoading(false);
    };
    initialize();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) { setProfile(null); setSubmittedLetters([]); setActiveTab('mahasiswa'); }
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    let cancelled = false;
    const refreshProfile = async () => {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      if (!error && !cancelled) {
        setProfile(data);
        setFormData(prev => ({ ...prev, nama: data.full_name || '', nim: data.nim || '', ttl: data.birth_info || '' }));
        try { await loadRequests(data); } catch (e) { console.error(e); }
      }
    };
    refreshProfile();
    return () => { cancelled = true; };
  }, [session?.user?.id]);

  const handleAuthSubmit = async (e) => {
    e.preventDefault(); setAuthBusy(true); setAuthMessage('');
    try {
      if (authMode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: authForm.email.trim().toLowerCase(),
          password: authForm.password,
          options: { data: { full_name: authForm.nama.trim(), nim: authForm.nim.trim(), birth_info: authForm.ttl.trim() } }
        });
        if (error) throw error;
        setAuthMessage(data.session ? 'Registrasi berhasil. Silakan masuk.' : 'Registrasi berhasil. Periksa email untuk konfirmasi akun, lalu login.');
        setAuthMode('login');
      } else {
        const { data, error } = await supabase.functions.invoke('login-with-id', { body: { login_id: authForm.loginId.trim(), password: authForm.password } });
        if (error) throw error;
        if (!data?.access_token || !data?.refresh_token) throw new Error(data?.error || 'ID pengguna atau password tidak sesuai.');
        const { error: setError } = await supabase.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
        if (setError) throw setError;
        setAuthMessage('Login berhasil.');
      }
    } catch (error) {
      setAuthMessage(error.message || 'Terjadi kesalahan autentikasi.');
    } finally { setAuthBusy(false); }
  };

  const handleLogout = async () => { await supabase.auth.signOut(); setProfile(null); setSession(null); setSubmittedLetters([]); };

  const letterTypes = [
    {
      id: 'judul_skripsi',
      name: '1. Permohonan Pengajuan Judul Skripsi',
      category: 'otomatis',
      desc: 'Instan Terbit - Pengajuan usulan 2 judul skripsi lengkap latar belakang dan rumusan masalah.'
    },
    {
      id: 'pembimbing_proposal',
      name: '2. Permohonan Pengajuan Pembimbing Proposal Skripsi',
      category: 'otomatis',
      desc: 'Instan Terbit - Surat permohonan penunjukan dosen pembimbing proposal.'
    },
    {
      id: 'pernyataan_perbaikan',
      name: '3. Surat Pernyataan Perbaikan Hasil Seminar Proposal',
      category: 'otomatis',
      desc: 'Instan Terbit - Pernyataan perbaikan setelah seminar proposal selesai.'
    },
    {
      id: 'izin_riset',
      name: '4. Surat Pengajuan Izin Riset & Penelitian',
      category: 'otomatis',
      desc: 'Instan Terbit - Permohonan izin riset lapangan beserta lampiran berkas.'
    },
    {
      id: 'pembimbing_1',
      name: '5. Permohonan Pembimbing I Skripsi',
      category: 'otomatis',
      desc: 'Instan Terbit - Surat permohonan penetapan pembimbing I skripsi.'
    },
    {
      id: 'acc_pembimbing_proposal',
      name: 'A. Pengajuan Pembimbing Proposal (ACC Kaprodi)',
      category: 'acc',
      desc: 'Memerlukan ACC - Kaprodi akan mengisi dan menetapkan dosen pembimbing.'
    },
    {
      id: 'acc_riset',
      name: 'B. Surat Izin Riset & Penelitian - Paket Lengkap (ACC Kaprodi)',
      category: 'acc',
      desc: 'Memerlukan ACC - Paket lengkap riset dengan verifikasi berkas oleh prodi.'
    },
    {
      id: 'acc_pembimbing_1',
      name: 'C. Pengajuan Pembimbing 1 (ACC Kaprodi)',
      category: 'acc',
      desc: 'Memerlukan ACC - Kaprodi mengisi dosen pembimbing 1 skripsi.'
    }
  ];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const selected = letterTypes.find(l => l.id === selectedLetterType);
    if (!selected || !profile) return;
    const payload = {
      user_id: session.user.id,
      letter_type: selected.id,
      title: selected.name,
      category: selected.category,
      student_name: profile.full_name,
      student_nim: profile.nim,
      form_data: { ...formData, nama: profile.full_name, nim: profile.nim, ttl: profile.birth_info || formData.ttl },
      status: selected.category === 'otomatis' ? 'issued' : 'pending',
    };
    const { data: saved, error } = await supabase.from('letter_requests').insert(payload).select('*').single();
    if (error) { alert(`Pengajuan belum tersimpan: ${error.message}`); return; }
    if (selected.category === 'otomatis') {
      setGeneratedInstantLetter({ type: selectedLetterType, title: selected.name, data: payload.form_data, date: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) });
    } else {
      setSubmittedLetters(prev => [mapRequest(saved), ...prev]);
      alert('Pengajuan surat berhasil disimpan dan dikirim ke Kaprodi.');
      setSelectedLetterType(null);
    }
  };

  const handleApprove = async (id) => {
    if (!approvalForm.namaDosen.trim()) { alert('Nama dosen pembimbing wajib diisi sebelum menyetujui pengajuan.'); return; }
    const { data, error } = await supabase.from('letter_requests').update({ status: 'approved', assigned_dosen: approvalForm.namaDosen.trim(), assigned_nipy: approvalForm.nipyDosen.trim(), admin_note: approvalForm.catatan.trim(), processed_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) { alert(`Persetujuan gagal disimpan: ${error.message}`); return; }
    setSubmittedLetters(prev => prev.map(item => item.id === id ? mapRequest(data) : item));
    setSelectedApprovalId(null); setApprovalForm({ namaDosen: '', nipyDosen: '', catatan: '', alasanPenolakan: '' });
  };

  const handleReject = async (id) => {
    if (!approvalForm.alasanPenolakan.trim()) { alert('Alasan penolakan wajib diisi agar mahasiswa mengetahui perbaikannya.'); return; }
    const { data, error } = await supabase.from('letter_requests').update({ status: 'rejected', rejection_reason: approvalForm.alasanPenolakan.trim(), processed_at: new Date().toISOString() }).eq('id', id).select('*').single();
    if (error) { alert(`Penolakan gagal disimpan: ${error.message}`); return; }
    setSubmittedLetters(prev => prev.map(item => item.id === id ? mapRequest(data) : item));
    setSelectedApprovalId(null); setApprovalForm({ namaDosen: '', nipyDosen: '', catatan: '', alasanPenolakan: '' });
  };

  const getPdfFileName = () => {
    const student = generatedInstantLetter?.data?.nama || 'Mahasiswa-KPI';
    const safeStudent = student.normalize('NFKD').replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-+|-+$/g, '');
    return `Surat-KPI-${safeStudent || 'Mahasiswa'}-${Date.now()}.pdf`;
  };

  const blobToBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

  const createLetterPdf = async () => {
    const element = document.querySelector('.print-area');
    if (!element) throw new Error('Pratinjau surat tidak ditemukan.');
    const fileName = getPdfFileName();
    const options = {
      margin: [12, 12, 12, 12],
      filename: fileName,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['css', 'legacy'] }
    };
    const blob = await html2pdf().set(options).from(element).outputPdf('blob');
    return { blob, fileName };
  };

  const handleDownloadPdf = async () => {
    try {
      const { blob, fileName } = await createLetterPdf();
      if (Capacitor.isNativePlatform()) {
        const base64 = await blobToBase64(blob);
        const savedFile = await Filesystem.writeFile({
          path: fileName,
          data: base64,
          directory: Directory.Documents,
          recursive: true
        });
        await Share.share({
          title: fileName,
          text: 'Dokumen surat Persuratan KPI UINKA',
          url: savedFile.uri,
          dialogTitle: 'Simpan atau bagikan surat PDF'
        });
        alert('PDF berhasil dibuat dan disimpan pada penyimpanan dokumen aplikasi. Gunakan menu berbagi untuk menyimpan salinan ke perangkat atau aplikasi lain.');
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
      }
    } catch (error) {
      console.error('Gagal membuat PDF:', error);
      alert(`PDF belum berhasil dibuat. ${error?.message || 'Silakan coba kembali.'}`);
    }
  };

  const handlePrint = async () => {
    // Android WebView tidak selalu menyediakan dialog window.print().
    // Pada Android, buat PDF lalu buka menu berbagi agar pengguna dapat memilih Print.
    if (Capacitor.isNativePlatform()) {
      await handleDownloadPdf();
      return;
    }
    window.print();
  };

  if (authLoading) return <div className="min-h-screen flex items-center justify-center text-emerald-800">Memuat akun Persuratan KPI UINKA...</div>;
  if (!session || !profile) return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 border border-emerald-100">
        <div className="text-center mb-6"><img src="/logo-uinka.png" alt="Logo UINKA" className="w-24 h-24 object-contain mx-auto mb-3"/><h1 className="text-xl font-bold text-emerald-900">Persuratan KPI UINKA</h1><p className="text-xs text-gray-500">Fakultas Hukum dan Komunikasi Islam</p></div>
        <div className="flex rounded-lg bg-gray-100 p-1 mb-5"><button type="button" onClick={() => {setAuthMode('login');setAuthMessage('')}} className={`flex-1 py-2 rounded-md text-sm font-semibold ${authMode==='login'?'bg-white shadow text-emerald-800':'text-gray-500'}`}>Login</button><button type="button" onClick={() => {setAuthMode('register');setAuthMessage('')}} className={`flex-1 py-2 rounded-md text-sm font-semibold ${authMode==='register'?'bg-white shadow text-emerald-800':'text-gray-500'}`}>Registrasi Mahasiswa</button></div>
        <form onSubmit={handleAuthSubmit} className="space-y-3">
          {authMode==='register' ? <>
            <label className="block text-xs font-semibold text-gray-700">Nama lengkap<input required value={authForm.nama} onChange={e=>setAuthForm(v=>({...v,nama:e.target.value}))} className="w-full mt-1 border rounded-lg px-3 py-2" placeholder="Nama sesuai identitas"/></label>
            <label className="block text-xs font-semibold text-gray-700">NIM<input required value={authForm.nim} onChange={e=>setAuthForm(v=>({...v,nim:e.target.value}))} className="w-full mt-1 border rounded-lg px-3 py-2" placeholder="Nomor Induk Mahasiswa"/></label>
            <label className="block text-xs font-semibold text-gray-700">Tempat, tanggal lahir<input required value={authForm.ttl} onChange={e=>setAuthForm(v=>({...v,ttl:e.target.value}))} className="w-full mt-1 border rounded-lg px-3 py-2" placeholder="Contoh: Kuala Tungkal, 10 Januari 2004"/></label>
            <label className="block text-xs font-semibold text-gray-700">Email aktif untuk konfirmasi dan pemulihan akun<input type="email" required value={authForm.email} onChange={e=>setAuthForm(v=>({...v,email:e.target.value}))} className="w-full mt-1 border rounded-lg px-3 py-2" placeholder="nama@email.com"/></label>
          </> : <label className="block text-xs font-semibold text-gray-700">NIM mahasiswa atau username admin<input required value={authForm.loginId} onChange={e=>setAuthForm(v=>({...v,loginId:e.target.value}))} className="w-full mt-1 border rounded-lg px-3 py-2" placeholder="NIM atau KPIUINKA"/></label>}
          <label className="block text-xs font-semibold text-gray-700">Password<input type="password" required minLength={8} value={authForm.password} onChange={e=>setAuthForm(v=>({...v,password:e.target.value}))} className="w-full mt-1 border rounded-lg px-3 py-2" placeholder="Minimal 8 karakter"/></label>
          {authMessage && <p className="text-xs rounded-lg bg-emerald-50 text-emerald-800 p-3">{authMessage}</p>}
          <button disabled={authBusy} className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold py-3 rounded-lg">{authBusy?'Memproses...':authMode==='login'?'Masuk':'Buat akun mahasiswa'}</button>
        </form>
        <p className="text-[11px] text-gray-500 mt-4">Akun admin dibuat dan diberi hak akses melalui Supabase oleh pengelola. Registrasi publik hanya membuat akun mahasiswa.</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="app-header bg-emerald-800 text-white shadow-md no-print">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row justify-between items-center">
          <div className="flex items-center space-x-3 mb-2 sm:mb-0">
            <div className="bg-white p-2 rounded-full text-emerald-800 font-bold">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold">Sistem Persuratan Akademik KPI</h1>
              <p className="text-xs text-emerald-200">{profile.full_name} · {profile.role === 'admin' ? 'Administrator' : `NIM ${profile.nim}`}</p>
            </div>
          </div>
          <div className="flex bg-emerald-900 rounded-lg p-1 border border-emerald-700">
            <button
              onClick={() => { setActiveTab('mahasiswa'); setGeneratedInstantLetter(null); setSelectedLetterType(null); }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeTab === 'mahasiswa' ? 'bg-white text-emerald-900 shadow' : 'text-emerald-100 hover:text-white'}`}
            >
              Portal Mahasiswa
            </button>
            {profile.role === 'admin' && <button
              onClick={() => { setActiveTab('admin'); setGeneratedInstantLetter(null); setSelectedLetterType(null); }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition ${activeTab === 'admin' ? 'bg-white text-emerald-900 shadow' : 'text-emerald-100 hover:text-white'}`}
            >
              Portal Kaprodi / Admin
            </button>}
            <button onClick={handleLogout} className="px-3 py-2 rounded-md text-sm text-white hover:bg-emerald-700">Keluar</button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-6xl w-full mx-auto p-4 sm:p-6">
        {activeTab === 'mahasiswa' ? (
          <div>
            {!selectedLetterType && !generatedInstantLetter ? (
              <div>
                <div className="welcome-panel bg-white rounded-xl shadow-sm p-6 mb-6 border border-emerald-100">
                  <h2 className="text-xl font-bold text-gray-800 mb-2">Selamat Datang di Layanan Surat Mandiri KPI</h2>
                  <p className="text-sm text-gray-600 mb-4">
                    Pilih jenis surat yang Anda butuhkan. Surat Otomatis akan langsung terbit instan setelah Anda mengisi formulir, sedangkan Surat Pengajuan akan diteruskan ke Kaprodi untuk proses ACC & penunjukan dosen.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4">
                      <h3 className="font-semibold text-emerald-900 text-sm mb-1 flex items-center">
                        <CheckCircle className="w-4 h-4 mr-1.5 text-emerald-600" /> Surat Otomatis (Instan Terbit)
                      </h3>
                      <p className="text-xs text-emerald-700">Menggunakan kop resmi universitas dan identitas Fakultas Hukum dan Komunikasi Islam serta Program Studi KPI.</p>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h3 className="font-semibold text-blue-900 text-sm mb-1 flex items-center">
                        <Clock className="w-4 h-4 mr-1.5 text-blue-600" /> Surat Pengajuan (Memerlukan ACC)
                      </h3>
                      <p className="text-xs text-blue-700">Menggunakan kop resmi universitas, memerlukan persetujuan dan pengisian dosen pembimbing oleh Kaprodi.</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 mb-6">
                  <h3 className="font-bold text-gray-800 mb-3">Riwayat Pengajuan Saya</h3>
                  {submittedLetters.length === 0 ? <p className="text-xs text-gray-500">Belum ada pengajuan surat.</p> : <div className="space-y-3">{submittedLetters.map(item => <div key={item.id} className="border-b last:border-0 pb-3 last:pb-0 flex flex-col sm:flex-row sm:justify-between gap-2"><div><p className="text-sm font-semibold text-gray-800">{item.title}</p><p className="text-xs text-gray-500">{item.date || '-'} · {item.id}</p>{item.catatanAdmin && <p className="text-xs text-red-700 mt-1">Catatan admin: {item.catatanAdmin}</p>}</div><span className={`text-xs font-bold rounded-full px-3 py-1 h-fit ${item.status==='Approved' || item.status==='Issued' ? 'bg-emerald-100 text-emerald-800' : item.status==='Rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>{item.status==='Approved'?'Disetujui':item.status==='Issued'?'Terbit':item.status==='Rejected'?'Ditolak':'Menunggu'}</span></div>)}</div>}
                </div>

                <h3 className="text-lg font-bold text-gray-800 mb-4">Daftar Layanan Surat</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {letterTypes.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setSelectedLetterType(item.id)}
                      className={`bg-white rounded-xl p-5 shadow-sm border transition cursor-pointer hover:shadow-md flex flex-col justify-between ${
                        item.category === 'otomatis' ? 'border-l-4 border-l-emerald-600' : 'border-l-4 border-l-blue-600'
                      }`}
                    >
                      <div>
                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mb-2 ${
                          item.category === 'otomatis' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                        }`}>
                          {item.category === 'otomatis' ? 'Instan Terbit' : 'Memerlukan ACC'}
                        </span>
                        <h4 className="font-bold text-gray-800 text-sm mb-1">{item.name}</h4>
                        <p className="text-xs text-gray-500 mb-4">{item.desc}</p>
                      </div>
                      <button className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 flex items-center">
                        Buat Surat &rarr;
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : generatedInstantLetter ? (
              /* PREVIEW INSTANT LETTER */
              <div>
                <div className="flex justify-between items-center mb-4 no-print bg-white p-4 rounded-xl shadow-sm">
                  <button
                    onClick={() => setGeneratedInstantLetter(null)}
                    className="flex items-center text-sm font-semibold text-gray-600 hover:text-gray-900"
                  >
                    <ArrowLeft className="w-4 h-4 mr-1" /> Kembali ke Pilihan Surat
                  </button>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={handlePrint}
                      className="bg-slate-700 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center shadow-sm transition"
                    >
                      <Printer className="w-4 h-4 mr-2" /> Cetak Surat
                    </button>
                    <button
                      onClick={handleDownloadPdf}
                      className="bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center shadow-sm transition"
                    >
                      <Download className="w-4 h-4 mr-2" /> Unduh PDF
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-xl shadow-lg p-8 sm:p-12 print-area max-w-3xl mx-auto text-gray-900 leading-relaxed text-sm">
                  {/* Kop surat resmi universitas dan identitas Fakultas/Program Studi */}
                  <OfficialLetterhead />
                  {generatedInstantLetter.type === 'pembimbing_1' && (
                    <div>
                      <div className="text-right mb-6">
                        Kuala Tungkal, {generatedInstantLetter.data.tanggalSurat || '...'}
                      </div>
                      <div className="mb-4">
                        <table className="w-full text-xs sm:text-sm">
                          <tbody>
                            <tr><td className="w-24">Nomor</td><td className="w-4">:</td><td>-</td></tr>
                            <tr><td>Lampiran</td><td>:</td><td>1 (Satu Berkas)</td></tr>
                            <tr><td>Prihal</td><td>:</td><td><strong>Permohonan Pembimbing I Skripsi</strong></td></tr>
                          </tbody>
                        </table>
                      </div>
                      <div className="mb-6">
                        <p className="mb-2">Kepada Yth,</p>
                        <p className="font-bold">Ketua Program Studi Komunikasi dan Penyiaran Islam</p>
                        <p>Universitas Islam An-Nadwah Kuala Tungkal</p>
                        <p className="text-xs">Di_</p>
                        <p className="pl-6 font-semibold">Tempat</p>
                      </div>
                      <p className="mb-4">Assalamu’alaikum Warohmatullahi Wabarokatuh,</p>
                      <p className="mb-4 text-justify">
                        Dalam rangka memenuhi syarat-syarat untuk memperoleh gelar sarjana strata satu (S1) dalam Ilmu Komunikasi dan Penyiaran Islam (KPI) pada Universitas Islam An-Nadwah Kuala Tungkal, Dengan Ini Saya:
                      </p>
                      <div className="pl-6 mb-4 space-y-1">
                        <table className="w-full">
                          <tbody>
                            <tr><td className="w-48">Nama</td><td className="w-4">:</td><td>{generatedInstantLetter.data.nama || '.............................................'}</td></tr>
                            <tr><td>Tempat, Tanggal Lahir</td><td>:</td><td>{generatedInstantLetter.data.ttl || '.............................................'}</td></tr>
                            <tr><td>Nim</td><td>:</td><td>{generatedInstantLetter.data.nim || '.............................................'}</td></tr>
                            <tr><td>Program Studi</td><td>:</td><td>Komunikasi dan Penyiaran Islam (KPI)</td></tr>
                            <tr><td>Fakultas</td><td>:</td><td>Hukum dan Komunikasi Islam</td></tr>
                            <tr><td>Tahun Akademik</td><td>:</td><td>{generatedInstantLetter.data.tahunAkademik || '.............................................'}</td></tr>
                          </tbody>
                        </table>
                      </div>
                      <p className="mb-4 text-justify">
                        Mengajukan permohonan kepada Bapak/Ibu untuk berkenan menunjuk Dosen Pembimbing I Skripsi bagi saya. Adapun penelitian saya berjudul <strong>{generatedInstantLetter.data.judulSkripsi || '((judul skripsi))'}</strong>. Demikian surat permohonan ini saya sampaikan. Besar harapan saya agar Bapak/Ibu berkenan mengabulkan permohonan ini. Atas perhatian dan bantuan Bapak/Ibu, saya ucapkan terima kasih.
                      </p>
                      <div className="mt-12 flex justify-end">
                        <div className="text-center w-48">
                          <p className="mb-16">Hormat Saya,</p>
                          <p className="font-bold underline">{generatedInstantLetter.data.nama || '((Nama Mahasiswa))'}</p>
                          <p className="text-xs">NIM. {generatedInstantLetter.data.nim || '((NIM.))'}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {generatedInstantLetter.type === 'pembimbing_proposal' && (
                    <div>
                      <div className="text-right mb-6">
                        Kuala Tungkal, {generatedInstantLetter.data.tanggalSurat || '...'}
                      </div>
                      <div className="mb-4">
                        <table className="w-full text-xs sm:text-sm">
                          <tbody>
                            <tr><td className="w-24">Nomor</td><td className="w-4">:</td><td>-</td></tr>
                            <tr><td>Lampiran</td><td>:</td><td>1 (Satu Berkas)</td></tr>
                            <tr><td>Prihal</td><td>:</td><td><strong>Permohonan Pengajuan Pembimbing Proposal Skripsi</strong></td></tr>
                          </tbody>
                        </table>
                      </div>
                      <div className="mb-6">
                        <p className="mb-2">Kepada Yth,</p>
                        <p className="font-bold">Ketua Program Studi Komunikasi dan Penyiaran Islam</p>
                        <p>Universitas Islam An-Nadwah Kuala Tungkal</p>
                        <p className="text-xs">Di_</p>
                        <p className="pl-6 font-semibold">Tempat</p>
                      </div>
                      <p className="mb-4">Assalamu’alaikum Warohmatullahi Wabarokatuh,</p>
                      <p className="mb-4 text-justify">
                        Dalam rangka memenuhi syarat-syarat untuk memperoleh gelar sarjana strata satu (S1) dalam Ilmu Komunikasi dan Penyiaran Islam (KPI) pada Universitas Islam An-Nadwah Kuala Tungkal, Dengan Ini Saya:
                      </p>
                      <div className="pl-6 mb-4 space-y-1">
                        <table className="w-full">
                          <tbody>
                            <tr><td className="w-48">Nama</td><td className="w-4">:</td><td>{generatedInstantLetter.data.nama || '.............................................'}</td></tr>
                            <tr><td>Tempat, Tanggal Lahir</td><td>:</td><td>{generatedInstantLetter.data.ttl || '.............................................'}</td></tr>
                            <tr><td>Nim</td><td>:</td><td>{generatedInstantLetter.data.nim || '.............................................'}</td></tr>
                            <tr><td>Program Studi</td><td>:</td><td>Komunikasi dan Penyiaran Islam (KPI)</td></tr>
                            <tr><td>Fakultas</td><td>:</td><td>Hukum dan Komunikasi Islam</td></tr>
                            <tr><td>Tahun Akademik</td><td>:</td><td>{generatedInstantLetter.data.tahunAkademik || '.............................................'}</td></tr>
                          </tbody>
                        </table>
                      </div>
                      <p className="mb-4 text-justify">
                        Mengajukan permohonan kepada Bapak/Ibu untuk berkenan menunjuk Dosen Pembimbing Proposal Skripsi bagi saya. Adapun penelitian saya berjudul <strong>{generatedInstantLetter.data.judulSkripsi || '((judul skripsi))'}</strong>. Demikian surat permohonan ini saya sampaikan. Besar harapan saya agar Bapak/Ibu berkenan mengabulkan permohonan ini. Atas perhatian dan bantuan Bapak/Ibu, saya ucapkan terima kasih.
                      </p>
                      <div className="mt-12 flex justify-end">
                        <div className="text-center w-48">
                          <p className="mb-16">Hormat Saya,</p>
                          <p className="font-bold underline">{generatedInstantLetter.data.nama || '((Nama Mahasiswa))'}</p>
                          <p className="text-xs">NIM. {generatedInstantLetter.data.nim || '((NIM.))'}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {generatedInstantLetter.type === 'izin_riset' && (
                    <div>
                      <div className="text-right mb-6">
                        Kuala Tungkal, {generatedInstantLetter.data.tanggalSurat || '...'}
                      </div>
                      <div className="mb-4">
                        <table className="w-full text-xs sm:text-sm">
                          <tbody>
                            <tr><td className="w-24">Nomor</td><td className="w-4">:</td><td>-</td></tr>
                            <tr><td>Lampiran</td><td>:</td><td>1 (Satu Berkas)</td></tr>
                            <tr><td>Prihal</td><td>:</td><td><strong>Pengajuan Izin Riset</strong></td></tr>
                          </tbody>
                        </table>
                      </div>
                      <div className="mb-6">
                        <p className="mb-2">Kepada Yth,</p>
                        <p className="font-bold">Ketua Program Studi Komunikasi dan Penyiaran Islam</p>
                        <p>Universitas Islam An-Nadwah Kuala Tungkal</p>
                        <p className="text-xs">Di_</p>
                        <p className="pl-6 font-semibold">Tempat</p>
                      </div>
                      <p className="mb-4">Assalamu’alaikum Warohmatullahi Wabarokatuh,</p>
                      <p className="mb-4 text-justify">
                        Sehubung telah diperbaiki proposal skripsi berdasarkan hasil catatan seminar proposal skripsi mahasiswa/i:
                      </p>
                      <div className="pl-6 mb-4 space-y-1">
                        <table className="w-full">
                          <tbody>
                            <tr><td className="w-48">Nama</td><td className="w-4">:</td><td>{generatedInstantLetter.data.nama || '.............................................'}</td></tr>
                            <tr><td>Tempat, Tanggal Lahir</td><td>:</td><td>{generatedInstantLetter.data.ttl || '.............................................'}</td></tr>
                            <tr><td>Nim</td><td>:</td><td>{generatedInstantLetter.data.nim || '.............................................'}</td></tr>
                            <tr><td>Program Studi</td><td>:</td><td>Komunikasi dan Penyiaran Islam (KPI)</td></tr>
                            <tr><td>Fakultas</td><td>:</td><td>Hukum dan Komunikasi Islam</td></tr>
                            <tr><td>Tahun Akademik</td><td>:</td><td>{generatedInstantLetter.data.tahunAkademik || '.............................................'}</td></tr>
                            <tr><td>Judul Skripsi</td><td>:</td><td><strong>{generatedInstantLetter.data.judulSkripsi || '.............................................'}</strong></td></tr>
                            <tr><td>Dosen Pembimbing</td><td>:</td><td>{generatedInstantLetter.data.namaDosenPembimbing || '.............................................'} (NIPY. {generatedInstantLetter.data.nipyDosen || '...'})</td></tr>
                          </tbody>
                        </table>
                      </div>
                      <p className="mb-2">Dengan ini saya lampirkan syarat-syarat pengajuan izin riset sebagai berikut:</p>
                      <ol className="list-decimal pl-6 mb-4 space-y-1">
                        <li>Surat Pengajuan izin riset</li>
                        <li>Surat pernyataan perbaikan hasil seminar proposal</li>
                        <li>Berita acara seminar proposal</li>
                      </ol>
                      <p className="mb-4 text-justify">
                        Maka dengan ini saya mengharapkan kepada bapak/ibu untuk dapat memberikan izin riset penelitian tersebut, demikian surat permohonan ini saya sampaikan, atas berkenan perhatiannya saya ucapkan terima kasih.
                      </p>
                      <p className="mb-6">Wassalamualaikum Warohmatullahi Wabarokatuh</p>
                      <div className="mt-8 flex justify-end">
                        <div className="text-center w-48">
                          <p className="mb-16">Hormat Saya,</p>
                          <p className="font-bold underline">{generatedInstantLetter.data.nama || '((Nama Mahasiswa))'}</p>
                          <p className="text-xs">NIM. {generatedInstantLetter.data.nim || '((NIM.))'}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {generatedInstantLetter.type === 'judul_skripsi' && (
                    <div>
                      <div className="text-right mb-6">
                        Kuala Tungkal, {generatedInstantLetter.data.tanggalSurat || 'Tanggal Bulan Tahun'}
                      </div>
                      <div className="mb-4">
                        <table className="w-full text-xs sm:text-sm">
                          <tbody>
                            <tr><td className="w-24">Nomor</td><td className="w-4">:</td><td>-</td></tr>
                            <tr><td>Lampiran</td><td>:</td><td>1 (Satu Berkas)</td></tr>
                            <tr><td>Prihal</td><td>:</td><td><strong>Permohonan Pengajuan Judul Skripsi</strong></td></tr>
                          </tbody>
                        </table>
                      </div>
                      <div className="mb-6">
                        <p className="mb-2">Kepada Yth,</p>
                        <p className="font-bold">Ketua Program Studi Komunikasi dan Penyiaran Islam</p>
                        <p>Universitas Islam An-Nadwah Kuala Tungkal</p>
                        <p className="text-xs">Di_</p>
                        <p className="pl-6 font-semibold">Tempat</p>
                      </div>
                      <p className="mb-4">Assalamu’alaikum Warohmatullahi Wabarokatuh,</p>
                      <p className="mb-4 text-justify">
                        Dalam rangka memenuhi syarat-syarat untuk memperoleh gelar sarjana strata satu (S1) dalam Ilmu Komunikasi dan Penyiaran Islam (KPI) pada Universitas Islam An-Nadwah Kuala Tungkal, Dengan Ini Saya:
                      </p>
                      <div className="pl-6 mb-4 space-y-1">
                        <table className="w-full">
                          <tbody>
                            <tr><td className="w-48">Nama</td><td className="w-4">:</td><td>{generatedInstantLetter.data.nama || '.............................................'}</td></tr>
                            <tr><td>Tempat, Tanggal Lahir</td><td>:</td><td>{generatedInstantLetter.data.ttl || '.............................................'}</td></tr>
                            <tr><td>Nim</td><td>:</td><td>{generatedInstantLetter.data.nim || '.............................................'}</td></tr>
                            <tr><td>Program Studi</td><td>:</td><td>Komunikasi dan Penyiaran Islam (KPI)</td></tr>
                            <tr><td>Fakultas</td><td>:</td><td>Hukum dan Komunikasi Islam</td></tr>
                            <tr><td>Tahun Akademik</td><td>:</td><td>{generatedInstantLetter.data.tahunAkademik || '.............................................'}</td></tr>
                          </tbody>
                        </table>
                      </div>

                      <div className="space-y-4 mb-6">
                        <div>
                          <p className="font-bold">Judul ke 1 :</p>
                          <p><strong>Judul:</strong> {generatedInstantLetter.data.judul1 || '................................'}</p>
                          <p className="mt-1"><strong>Latar Belakang:</strong> {generatedInstantLetter.data.latarBelakang1 || '................................'}</p>
                          <p className="mt-1"><strong>Rumusan Masalah:</strong></p>
                          <ul className="list-disc pl-5 text-xs">
                            <li>{generatedInstantLetter.data.masalah1_1 || 'Rumusan Masalah 1'}</li>
                            <li>{generatedInstantLetter.data.masalah1_2 || 'Rumusan Masalah 2'}</li>
                            <li>{generatedInstantLetter.data.masalah1_3 || 'Rumusan Masalah 3'}</li>
                          </ul>
                        </div>

                        <div>
                          <p className="font-bold">Judul ke 2 :</p>
                          <p><strong>Judul:</strong> {generatedInstantLetter.data.judul2 || '................................'}</p>
                          <p className="mt-1"><strong>Latar Belakang:</strong> {generatedInstantLetter.data.latarBelakang2 || '................................'}</p>
                          <p className="mt-1"><strong>Rumusan Masalah:</strong></p>
                          <ul className="list-disc pl-5 text-xs">
                            <li>{generatedInstantLetter.data.masalah2_1 || 'Rumusan Masalah 1'}</li>
                            <li>{generatedInstantLetter.data.masalah2_2 || 'Rumusan Masalah 2'}</li>
                            <li>{generatedInstantLetter.data.masalah2_3 || 'Rumusan Masalah 3'}</li>
                          </ul>
                        </div>
                      </div>

                      <p className="mb-8 text-justify">
                        Demikian permohonan pengajuan judul skripsi ini kami ajukan, atas perhatian dan persetujuan saya Ucapkan Terimakasih.
                      </p>
                      <div className="flex justify-end">
                        <div className="text-center w-48">
                          <p className="mb-16">Pemohon,</p>
                          <p className="font-bold underline">{generatedInstantLetter.data.nama || 'Nama Mahasiswa'}</p>
                          <p className="text-xs">NIM. {generatedInstantLetter.data.nim || 'NIM.'}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {generatedInstantLetter.type === 'pernyataan_perbaikan' && (
                    <div>
                      <div className="text-center font-bold text-base mb-6 tracking-wide">
                        SURAT PERNYATAAN<br/>PERBAIKAN HASIL SEMINAR PROPOSAL
                      </div>
                      <p className="mb-4">Yang bertanda tangan dibawah ini,</p>
                      <div className="pl-6 mb-4 space-y-1">
                        <table className="w-full">
                          <tbody>
                            <tr><td className="w-48">Nama</td><td className="w-4">:</td><td>{generatedInstantLetter.data.nama || '.............................................'}</td></tr>
                            <tr><td>Tempat, Tanggal Lahir</td><td>:</td><td>{generatedInstantLetter.data.ttl || '.............................................'}</td></tr>
                            <tr><td>Nim</td><td>:</td><td>{generatedInstantLetter.data.nim || '.............................................'}</td></tr>
                            <tr><td>Program Studi</td><td>:</td><td>Komunikasi dan Penyiaran Islam (KPI)</td></tr>
                            <tr><td>Fakultas</td><td>:</td><td>Hukum dan Komunikasi Islam</td></tr>
                            <tr><td>Tahun Akademik</td><td>:</td><td>{generatedInstantLetter.data.tahunAkademik || '.............................................'}</td></tr>
                          </tbody>
                        </table>
                      </div>
                      <p className="mb-2">Menyatakan bahwa proposal skripsi yang berjudul:</p>
                      <p className="font-bold mb-4 pl-6">"{generatedInstantLetter.data.judulSkripsi || 'Judul Proposal'}"</p>
                      <p className="mb-2">Telah di seminarkan pada,</p>
                      <div className="pl-6 mb-4 space-y-1">
                        <table className="w-full">
                          <tbody>
                            <tr><td className="w-48">Hari, Tanggal</td><td className="w-4">:</td><td>{generatedInstantLetter.data.hariSeminar}, {generatedInstantLetter.data.tanggalSeminar}</td></tr>
                            <tr><td>Jam</td><td className="w-4">:</td><td>{generatedInstantLetter.data.jamSeminar}</td></tr>
                            <tr><td>Tempat</td><td className="w-4">:</td><td>{generatedInstantLetter.data.tempatSeminar}</td></tr>
                          </tbody>
                        </table>
                      </div>
                      <p className="mb-2">Dengan dosen pembimbing dan penguji seminar proposal:</p>
                      <ol className="list-decimal pl-10 mb-4 space-y-1">
                        <li>{generatedInstantLetter.data.namaDosenPembimbing || 'Nama Dosen Pembimbing'} (Dosen Pembimbing)</li>
                        <li>{generatedInstantLetter.data.namaDosenPenguji || 'Nama Dosen Penguji'} (Dosen Penguji)</li>
                      </ol>
                      <p className="mb-2">Telah di perbaiki sesuai dengan hasil seminar. Adapun judul yang disetujui:</p>
                      <p className="font-bold mb-6 pl-6 text-emerald-800">"{generatedInstantLetter.data.judulDisetujui || generatedInstantLetter.data.judulSkripsi || 'Judul Disetujui'}"</p>
                      <p className="mb-12">Demikianlah surat pernyataan ini dibuat dengan sebenarnya.</p>

                      <div className="flex justify-between items-end mt-8">
                        <div className="text-center w-56">
                          <p className="font-semibold mb-1">Diketahui Oleh</p>
                          <p className="mb-20 font-medium">Dosen Pembimbing</p>
                          <p className="font-bold underline">{generatedInstantLetter.data.namaDosenPembimbing || '((nama dosen pembimbing))'}</p>
                          <p className="text-xs">NIPY. {generatedInstantLetter.data.nipyDosen || '..........................'}</p>
                        </div>
                        <div className="text-center w-48">
                          <p className="mb-24 font-medium">Mahasiswa</p>
                          <p className="font-bold underline">{generatedInstantLetter.data.nama || '((Nama Mahasiswa))'}</p>
                          <p className="text-xs">NIM. {generatedInstantLetter.data.nim || '((NIM.))'}</p>
                        </div>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            ) : (
              /* FORM INPUT */
              <div className="bg-white rounded-xl shadow-sm p-6 sm:p-8 max-w-2xl mx-auto">
                <div className="flex justify-between items-center mb-6 pb-4 border-b">
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">
                      {letterTypes.find(l => l.id === selectedLetterType)?.name}
                    </h3>
                    <p className="text-xs text-gray-500">Lengkapi data diri di bawah ini untuk membuat surat.</p>
                  </div>
                  <button
                    onClick={() => setSelectedLetterType(null)}
                    className="text-xs text-gray-600 hover:text-gray-900 bg-gray-100 px-3 py-1.5 rounded-lg font-medium"
                  >
                    Batal
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Mahasiswa</label>
                      <input
                        type="text"
                        name="nama"
                        required
                        value={formData.nama}
                        onChange={handleInputChange}
                        placeholder="Contoh: Ahmad Fauzi"
                        className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">NIM</label>
                      <input
                        type="text"
                        name="nim"
                        required
                        value={formData.nim}
                        onChange={handleInputChange}
                        placeholder="Contoh: 220101001"
                        className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Tempat, Tanggal Lahir</label>
                      <input
                        type="text"
                        name="ttl"
                        value={formData.ttl}
                        onChange={handleInputChange}
                        placeholder="Contoh: Kuala Tungkal, 12 Agustus 2004"
                        className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Tahun Akademik</label>
                      <input
                        type="text"
                        name="tahunAkademik"
                        value={formData.tahunAkademik}
                        onChange={handleInputChange}
                        placeholder="Contoh: 2025/2026"
                        className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  {selectedLetterType === 'judul_skripsi' ? (
                    <div className="space-y-4 pt-2 border-t">
                      <h4 className="font-bold text-sm text-emerald-800">Usulan Judul 1</h4>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Judul 1</label>
                        <input
                          type="text"
                          name="judul1"
                          value={formData.judul1}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Latar Belakang Judul 1</label>
                        <textarea
                          name="latarBelakang1"
                          rows="2"
                          value={formData.latarBelakang1}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        ></textarea>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input type="text" name="masalah1_1" placeholder="Rumusan 1" value={formData.masalah1_1} onChange={handleInputChange} className="text-xs border rounded p-2" />
                        <input type="text" name="masalah1_2" placeholder="Rumusan 2" value={formData.masalah1_2} onChange={handleInputChange} className="text-xs border rounded p-2" />
                        <input type="text" name="masalah1_3" placeholder="Rumusan 3" value={formData.masalah1_3} onChange={handleInputChange} className="text-xs border rounded p-2" />
                      </div>

                      <h4 className="font-bold text-sm text-emerald-800 pt-2">Usulan Judul 2</h4>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Judul 2</label>
                        <input
                          type="text"
                          name="judul2"
                          value={formData.judul2}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Latar Belakang Judul 2</label>
                        <textarea
                          name="latarBelakang2"
                          rows="2"
                          value={formData.latarBelakang2}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        ></textarea>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input type="text" name="masalah2_1" placeholder="Rumusan 1" value={formData.masalah2_1} onChange={handleInputChange} className="text-xs border rounded p-2" />
                        <input type="text" name="masalah2_2" placeholder="Rumusan 2" value={formData.masalah2_2} onChange={handleInputChange} className="text-xs border rounded p-2" />
                        <input type="text" name="masalah2_3" placeholder="Rumusan 3" value={formData.masalah2_3} onChange={handleInputChange} className="text-xs border rounded p-2" />
                      </div>
                    </div>
                  ) : selectedLetterType === 'pernyataan_perbaikan' ? (
                    <div className="space-y-4 pt-2 border-t">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Judul Proposal Awal</label>
                        <input
                          type="text"
                          name="judulSkripsi"
                          value={formData.judulSkripsi}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Hari & Tanggal Seminar</label>
                          <input
                            type="text"
                            name="tanggalSeminar"
                            placeholder="Senin, 15 Mei 2026"
                            value={formData.tanggalSeminar}
                            onChange={handleInputChange}
                            className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Jam & Tempat</label>
                          <input
                            type="text"
                            name="tempatSeminar"
                            placeholder="09:00 WIB di Ruang Sidang"
                            value={formData.tempatSeminar}
                            onChange={handleInputChange}
                            className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Dosen Pembimbing</label>
                          <input
                            type="text"
                            name="namaDosenPembimbing"
                            value={formData.namaDosenPembimbing}
                            onChange={handleInputChange}
                            className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 mb-1">NIPY Dosen Pembimbing</label>
                          <input
                            type="text"
                            name="nipyDosen"
                            value={formData.nipyDosen}
                            onChange={handleInputChange}
                            className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Dosen Penguji</label>
                        <input
                          type="text"
                          name="namaDosenPenguji"
                          value={formData.namaDosenPenguji}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Judul Final Disetujui</label>
                        <input
                          type="text"
                          name="judulDisetujui"
                          value={formData.judulDisetujui}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Judul Skripsi / Penelitian</label>
                      <textarea
                        name="judulSkripsi"
                        rows="3"
                        required
                        value={formData.judulSkripsi}
                        onChange={handleInputChange}
                        placeholder="Masukkan judul skripsi lengkap Anda..."
                        className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                      ></textarea>
                    </div>
                  )}

                  {selectedLetterType === 'izin_riset' && (
                    <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Dosen Pembimbing</label>
                        <input
                          type="text"
                          name="namaDosenPembimbing"
                          value={formData.namaDosenPembimbing}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">NIPY Dosen Pembimbing</label>
                        <input
                          type="text"
                          name="nipyDosen"
                          value={formData.nipyDosen}
                          onChange={handleInputChange}
                          className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">Tanggal Surat</label>
                    <input
                      type="text"
                      name="tanggalSurat"
                      value={formData.tanggalSurat}
                      onChange={handleInputChange}
                      className="w-full text-sm border rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  <div className="pt-4">
                    <button
                      type="submit"
                      className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-medium py-2.5 rounded-lg text-sm transition shadow"
                    >
                      {letterTypes.find(l => l.id === selectedLetterType)?.category === 'otomatis' ? 'Terbitkan Surat Instan' : 'Kirim Pengajuan ke Kaprodi'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        ) : (
          /* ADMIN / KAPRODI DASHBOARD */
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm p-6 border border-emerald-100 flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-gray-800">Dashboard Persetujuan Kaprodi</h3>
                <p className="text-xs text-gray-500">Kelola dan berikan ACC serta penugasan dosen pembimbing untuk surat pengajuan mahasiswa.</p>
              </div>
              <div className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1.5 rounded-lg">
                Total Pengajuan: {submittedLetters.length}
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b bg-gray-50 font-bold text-xs text-gray-700 uppercase">
                Daftar Pengajuan Masuk
              </div>
              <div className="divide-y">
                {submittedLetters.length === 0 ? (
                  <div className="p-8 text-center text-sm text-gray-500">Belum ada pengajuan surat.</div>
                ) : submittedLetters.map((item) => (
                  <div key={item.id} className="p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-xs font-bold bg-gray-100 text-gray-700 px-2 py-0.5 rounded">{item.id}</span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          item.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : item.status === 'Rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {item.status === 'Approved' ? 'Disetujui' : item.status === 'Rejected' ? 'Ditolak' : 'Menunggu pemeriksaan'}
                        </span>
                      </div>
                      <h4 className="font-bold text-gray-900 text-sm">{item.title}</h4>
                      <p className="text-xs text-gray-600 mt-1">Mahasiswa: <strong className="text-gray-900">{item.studentName}</strong> ({item.nim}) | Tanggal: {item.date}</p>
                      {item.data?.judulSkripsi && <p className="text-xs text-gray-600 mt-1">Judul: {item.data.judulSkripsi}</p>}
                      {item.status === 'Approved' && <p className="text-xs text-emerald-700 mt-1">Dosen: <strong>{item.dosen}</strong>{item.nipyDosen ? ` (NIPY. ${item.nipyDosen})` : ''}</p>}
                      {item.catatanAdmin && <p className={`text-xs mt-1 ${item.status === 'Rejected' ? 'text-red-700' : 'text-gray-600'}`}>Catatan admin: {item.catatanAdmin}</p>}
                    </div>
                    <div className="flex-shrink-0">
                      {item.status === 'Pending' ? (
                        <button onClick={() => { setSelectedApprovalId(item.id); setApprovalForm({ namaDosen: '', nipyDosen: '', catatan: '', alasanPenolakan: '' }); }} className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold px-4 py-2 rounded-lg">Periksa Pengajuan</button>
                      ) : (
                        <span className={`text-xs font-semibold flex items-center ${item.status === 'Rejected' ? 'text-red-700' : 'text-emerald-700'}`}>
                          <ShieldCheck className="w-4 h-4 mr-1" /> {item.status === 'Rejected' ? 'Pengajuan ditolak' : 'Sudah disetujui'}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {selectedApprovalId && (() => {
              const request = submittedLetters.find(item => item.id === selectedApprovalId);
              if (!request) return null;
              return (
                <div className="fixed inset-0 z-50 bg-black/50 p-4 flex items-center justify-center no-print">
                  <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
                    <div className="flex justify-between items-start gap-4 mb-4">
                      <div><h4 className="text-lg font-bold text-gray-900">Pemeriksaan Pengajuan</h4><p className="text-xs text-gray-500">{request.id} · {request.studentName} · NIM {request.nim}</p></div>
                      <button onClick={() => setSelectedApprovalId(null)} className="text-gray-500 text-xl" aria-label="Tutup">×</button>
                    </div>
                    <div className="rounded-lg bg-gray-50 p-3 mb-4 text-sm">
                      <p className="font-semibold">{request.title}</p>
                      <p className="text-gray-600 mt-1">Judul/keperluan: {request.data?.judulSkripsi || 'Tidak dicantumkan'}</p>
                    </div>
                    <div className="space-y-3">
                      <div><label className="block text-xs font-semibold mb-1">Nama dosen pembimbing (wajib untuk ACC)</label><input value={approvalForm.namaDosen} onChange={e => setApprovalForm(v => ({ ...v, namaDosen: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Nama dan gelar dosen" /></div>
                      <div><label className="block text-xs font-semibold mb-1">NIPY dosen</label><input value={approvalForm.nipyDosen} onChange={e => setApprovalForm(v => ({ ...v, nipyDosen: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Nomor induk pegawai yayasan" /></div>
                      <div><label className="block text-xs font-semibold mb-1">Catatan pemeriksaan (opsional)</label><textarea value={approvalForm.catatan} onChange={e => setApprovalForm(v => ({ ...v, catatan: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" rows="2" placeholder="Catatan untuk arsip atau mahasiswa" /></div>
                      <div className="border-t pt-3"><label className="block text-xs font-semibold mb-1">Alasan penolakan (wajib jika menolak)</label><textarea value={approvalForm.alasanPenolakan} onChange={e => setApprovalForm(v => ({ ...v, alasanPenolakan: e.target.value }))} className="w-full border rounded-lg px-3 py-2 text-sm" rows="2" placeholder="Jelaskan dokumen atau data yang perlu diperbaiki" /></div>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 mt-5">
                      <button onClick={() => handleApprove(request.id)} className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm rounded-lg px-4 py-3">Setujui & Simpan</button>
                      <button onClick={() => handleReject(request.id)} className="flex-1 bg-red-600 hover:bg-red-700 text-white font-semibold text-sm rounded-lg px-4 py-3">Tolak Pengajuan</button>
                      <button onClick={() => setSelectedApprovalId(null)} className="sm:w-auto bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg px-4 py-3">Batal</button>
                    </div>
                    <p className="text-[11px] text-amber-700 mt-3">Catatan: perubahan pada tahap ini masih tersimpan sementara di perangkat/browser. Sinkronisasi Supabase akan dikerjakan pada tahap database.</p>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t mt-auto py-4 text-center text-xs text-gray-500 no-print">
        &copy; {new Date().getFullYear()} Program Studi Komunikasi dan Penyiaran Islam (KPI) - UINKA Kuala Tungkal
      </footer>
    </div>
  );
}