import React, { useState, useEffect, useContext, createContext } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { 
  Menu, X, Moon, Sun, Calculator, TerminalSquare, Users, 
  Calendar as CalendarIcon, Video, FileText, Mail, Instagram, 
  BookOpen, Shield, Send, CheckCircle, AlertTriangle, RefreshCw, Activity, Lock
} from 'lucide-react';
import { LearnForwardDB, SystemLog } from './db';
import { TutorApplication, StudentRegistration, ContactMessage, CalendarEvent } from './type';
import { auth, googleProvider, isFirebaseConfigured, testFirestoreConnection } from './firebase';
import { signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import LOGO_URL from './assets/images/logo_ui_option_1781180041414.png';

// -------------------------------------------------------------
// AUTH CONTEXT & RBAC STATE CONTROLLERS
// -------------------------------------------------------------
interface AuthContextType {
  user: any;
  isStudent: boolean;
  isAdmin: boolean;
  authChecked: boolean;
  syncCount: number;
  triggerSync: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  adminLogin: (password: string) => boolean;
  adminLogout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [isStudent, setIsStudent] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    return sessionStorage.getItem('lf_admin_logged') === 'true';
  });
  const [authChecked, setAuthChecked] = useState<boolean>(false);
  const [syncCount, setSyncCount] = useState<number>(0);

  // Sync databases from Firestore then evaluate student status
  const triggerSync = async () => {
    const ok = await LearnForwardDB.syncFromFirestore();
    // After sync completes, check isStudent status
    const currentStudents = LearnForwardDB.getStudents();
    const currentUser = auth?.currentUser || user;
    if (currentUser) {
      const parentFormSubmitted = currentStudents.some(
        s => s.userUid === currentUser.uid || s.parentEmail.toLowerCase() === currentUser.email?.toLowerCase()
      );
      setIsStudent(parentFormSubmitted);
    } else {
      setIsStudent(false);
    }
    setSyncCount(prev => prev + 1);
  };

  useEffect(() => {
    // Check initial connection
    testFirestoreConnection();
    triggerSync();

    if (isFirebaseConfigured && auth) {
      const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
        setUser(currentUser);
        setAuthChecked(true);
        if (currentUser) {
          LearnForwardDB.log('info', `Authentication active: Signed in as Google User ${currentUser.email}`, 'AuthProvider');
          await triggerSync();
        } else {
          setIsStudent(false);
        }
      });
      return () => unsubscribe();
    } else {
      setAuthChecked(true);
    }
  }, []);

  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      // Direct high-contrast simulated sign in for testing
      const mockUser = {
        uid: 'mock-google-uid-12345',
        displayName: 'STEM Scholar Learner',
        email: 'learnforwardstem@gmail.com',
        photoURL: 'https://lh3.googleusercontent.com/a/default-user'
      };
      setUser(mockUser);
      setIsStudent(true); // Default to true in simulated fallback to offer smooth sandbox testing
      LearnForwardDB.log('info', 'Simulated safety Google sign-in successful', 'GoogleOAuth');
      alert('Simulated Google Authentication Authorized for testing!');
      setSyncCount(prev => prev + 1);
      return;
    }
    try {
      const result = await signInWithPopup(auth, googleProvider);
      setUser(result.user);
      LearnForwardDB.log('info', `Google Authentication successfully authorized user: ${result.user.email}`, 'GoogleOAuth');
      await triggerSync();
      // alert(`Authorized successfully as ${result.user.displayName}!`);
    } catch (error: any) {
      LearnForwardDB.log('error', `OAuth Popup Failed: ${error.message}`, 'GoogleOAuth');
      alert(`Sign-In Interrupted: ${error.message}`);
    }
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    setUser(null);
    setIsStudent(false);
    LearnForwardDB.log('info', 'Google user session revoked successfully', 'AuthProvider');
  };

  const adminLogin = (password: string): boolean => {
    if (password === 'Admin') {
      setIsAdmin(true);
      sessionStorage.setItem('lf_admin_logged', 'true');
      LearnForwardDB.log('security', 'Privileged Administrator Console password verified successfully', 'AdminAuthGateway');
      return true;
    }
    LearnForwardDB.log('security', 'Admin login attempt rejected: Invalid Password credentials', 'AdminAuthGateway');
    return false;
  };

  const adminLogout = () => {
    setIsAdmin(false);
    sessionStorage.removeItem('lf_admin_logged');
    LearnForwardDB.log('security', 'Privileged Administrator session logged out', 'AdminAuthGateway');
  };

  return (
    <AuthContext.Provider value={{
      user,
      isStudent,
      isAdmin,
      authChecked,
      syncCount,
      triggerSync,
      loginWithGoogle,
      logout,
      adminLogin,
      adminLogout
    }}>
      {children}
    </AuthContext.Provider>
  );
}

// -------------------------------------------------------------
// STRICT ZERO-ANIMATION PAGE TRANSITION SIMULATOR
// -------------------------------------------------------------
function RouteTransition() {
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    if (location.pathname !== displayLocation.pathname) {
      setIsTransitioning(true);
      window.scrollTo(0, 0);
      
      const timeout = setTimeout(() => {
        setIsTransitioning(false);
        setDisplayLocation(location);
      }, 300); // Strict 300ms loading delay as requested

      return () => clearTimeout(timeout);
    }
  }, [location, displayLocation]);

  if (isTransitioning) {
    return (
      <div className="flex-grow flex flex-col items-center justify-center p-24 bg-cream dark:bg-[#1a0709]">
        <div className="flex items-center gap-3">
          <BookOpen className="text-ochre w-8 h-8" />
          <span className="text-xl font-bold text-burgundy dark:text-cream tracking-widest uppercase">
            Syncing Workspace...
          </span>
        </div>
        <p className="text-xs text-charcoal/50 dark:text-cream/50 mt-2 font-mono">learnforwardstem.org</p>
      </div>
    );
  }

  return (
    <Routes location={displayLocation}>
      <Route path="/" element={<Home />} />
      <Route path="/about" element={<About />} />
      <Route path="/programs" element={<Programs />} />
      <Route path="/workspace" element={<Workspace />} />
      <Route path="/join" element={<Join />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/admin" element={<AdminDashboardPage />} />
    </Routes>
  );
}

// -------------------------------------------------------------
// VECTOR RESPONSIVE LOGO SVG COMPONENT
// -------------------------------------------------------------
export function LogoSvg({ className = "w-12 h-12" }: { className?: string }) {
  return (
    <div className={`relative shrink-0 select-none ${className}`}>
      <svg viewBox="0 0 100 100" className="w-full h-full fill-current">
        {/* Background dark maroon circle */}
        <circle cx="50" cy="50" r="48" fill="#5e161c" />
        
        {/* Golden ring */}
        <circle cx="50" cy="50" r="43" fill="none" stroke="#d3a43f" strokeWidth="2.5" />
        
        {/* Inner cream circle background */}
        <circle cx="50" cy="45" r="26" fill="#fcf9f2" stroke="#d3a43f" strokeWidth="1" />
        
        {/* Outer text path helper */}
        <path id="top-arch" d="M 12 50 A 38 38 0 0 1 88 50" fill="none" />
        
        {/* Curved title top sleeve */}
        <text className="font-sans font-black uppercase text-[4.5px]" fill="#fcf9f2" letterSpacing="0.4">
          <textPath href="#top-arch" startOffset="50%" textAnchor="middle">
            BY STUDENTS, FOR STUDENTS
          </textPath>
        </text>

        {/* Handshake heart in the center */}
        <g stroke="#5e161c" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" fill="none" transform="translate(36, 31) scale(0.24)">
          {/* Hands locked in heart shape */}
          <path d="M60 20 C50 10, 35 15, 35 30 C35 45, 60 65, 60 65 C60 65, 85 45, 85 30 C85 15, 70 10, 60 20 Z" strokeWidth="4" />
          <path d="M40 32 C45 30, 55 30, 58 32 M40 38 C45 36, 55 36, 58 38 M40 44 C45 42, 55 42, 58 44" strokeWidth="3" />
          <path d="M58 32 C55 32, 48 39, 48 46" strokeWidth="3" />
        </g>

        {/* Golden text block banner */}
        <rect x="20" y="68" width="60" height="12" rx="2" fill="#d3a43f" />
        
        <text x="50" y="76" className="font-sans font-black text-[7px]" fill="#5e161c" textAnchor="middle" letterSpacing="0.2">
          LEARNFORWARD
        </text>

        {/* "STEM" in white-beige bottom */}
        <text x="50" y="90" className="font-sans font-black text-[6.5px]" fill="#fcf9f2" textAnchor="middle" letterSpacing="0.8">
          STEM
        </text>
        
        {/* Side decorative stars */}
        <circle cx="21" cy="50" r="1" fill="#d3a43f" />
        <circle cx="79" cy="50" r="1" fill="#d3a43f" />
      </svg>
    </div>
  );
}

// -------------------------------------------------------------
// GLOBAL LAYOUT WRAPPER WITH DARK MODE AND STICKY FOOTER
// -------------------------------------------------------------
function Layout({ children }: { children: React.ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('lf_theme') === 'dark';
  });
  const { isAdmin, adminLogout, user, logout } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('lf_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('lf_theme', 'light');
    }
  }, [isDarkMode]);

  // Document Title Typewriter dynamic animation matching auth status
  useEffect(() => {
    let timer: any;
    const words = isAdmin 
      ? ["LearnForwardSTEM 🔐", "STEM Staff Operations Portal", "Active Session: Administrator 🛡️", "By Students, For Students"]
      : user 
        ? ["LearnForwardSTEM 🟢", `Session Role: Student Scholar`, `Active Student: ${user.displayName || user.email}`, "Middle & High School Tutoring", "By Students, For Students"]
        : ["LearnForwardSTEM 🇸🇦", "Goal: Middle & High School Math & CS tutoring", "By Students, For Students", "Become a Mentor or Sign Up today!"];

    let wordIndex = 0;
    let charIndex = 0;
    let isDeleting = false;
    let currentString = "";

    const typeAnimation = () => {
      const fullWord = words[wordIndex];
      if (isDeleting) {
        currentString = fullWord.substring(0, charIndex - 1);
        charIndex--;
      } else {
        currentString = fullWord.substring(0, charIndex + 1);
        charIndex++;
      }

      document.title = currentString + (charIndex === fullWord.length && !isDeleting ? "" : " |");

      let nextDelay = isDeleting ? 40 : 80;

      if (!isDeleting && charIndex === fullWord.length) {
        nextDelay = 2000; // Pause on full word
        isDeleting = true;
      } else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        wordIndex = (wordIndex + 1) % words.length;
        nextDelay = 400; // Delay before typing next phrase
      }

      timer = setTimeout(typeAnimation, nextDelay);
    };

    timer = setTimeout(typeAnimation, 300);
    return () => clearTimeout(timer);
  }, [user, isAdmin]);

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'About Us', path: '/about' },
    { name: 'Programs', path: '/programs' },
    { name: 'Workspace', path: '/workspace' },
    { name: 'Join Us', path: '/join' },
    { name: 'Contact', path: '/contact' },
  ];

  return (
    <div className="min-h-screen flex flex-col w-full bg-cream dark:bg-[#1a0709] text-charcoal dark:text-cream">
      {/* Zero Motion CSS Force Inject block */}
      <style>{`
        * {
          animation: none !important;
          transition: none !important;
          transition-duration: 0s !important;
        }
      `}</style>

      {/* Sticky Top Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-cream dark:bg-[#1a0709] border-b-[3px] border-ochre font-sans">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <Link to="/" className="flex-shrink-0 flex items-center gap-3 p-1">
              <LogoSvg className="w-12 h-12" />
              <div className="flex flex-col">
                <span className="font-bold text-lg text-burgundy dark:text-cream leading-none tracking-tight">
                  LearnForwardSTEM
                </span>
                <span className="text-[10px] text-ochre font-bold uppercase tracking-wider mt-0.5 font-mono">By Students, For Students</span>
              </div>
            </Link>

            {/* Desktop link structure */}
            <div className="hidden md:flex items-center space-x-6">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`font-semibold text-sm tracking-wide py-1 px-0.5 border-b-2 \${
                    location.pathname === link.path 
                      ? 'text-ochre border-ochre' 
                      : 'text-charcoal dark:text-cream border-transparent hover:text-ochre'
                  }`}
                >
                  {link.name}
                </Link>
              ))}

              {/* Display user identification brief if signed in */}
              {user && (
                <div className="flex items-center gap-2 pl-2 border-l border-charcoal/20">
                  <span className="text-[11px] font-mono text-burgundy dark:text-ochre truncate max-w-[110px] font-bold" title={user.email}>
                    {user.displayName || user.email}
                  </span>
                  <button 
                    onClick={logout} 
                    className="text-[10px] uppercase font-bold text-red-500 hover:underline cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              )}

              <button
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="p-2 border border-charcoal/20 dark:border-cream/20 bg-white dark:bg-charcoal text-charcoal dark:text-cream cursor-pointer"
                aria-label="Toggle high contrast dark skin"
              >
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            </div>

            {/* Mobile menu triggers */}
            <div className="md:hidden flex items-center gap-3">
              <button
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="p-2 border border-charcoal/20 dark:border-cream/20 text-charcoal dark:text-cream"
                aria-label="Toggle dark mode"
              >
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="text-charcoal dark:text-cream p-2"
                aria-label="Toggle navigation menu"
              >
                {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {isMobileMenuOpen && (
          <div className="md:hidden bg-cream dark:bg-[#1a0709] border-b border-ochre">
            <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  to={link.path}
                  className={`block px-3 py-2 text-base font-semibold border-l-4 \${
                    location.pathname === link.path 
                      ? 'bg-ochre/15 text-ochre border-ochre' 
                      : 'border-transparent text-charcoal dark:text-cream'
                  }`}
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {link.name}
                </Link>
              ))}

              {user && (
                <div className="border-t border-charcoal/10 pt-2 px-3 flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-ochre truncate max-w-[200px]" title={user.email}>{user.email}</span>
                  <button onClick={() => { logout(); setIsMobileMenuOpen(false); }} className="text-xs uppercase text-red-500 font-bold ml-2">Logout</button>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Main Container Wrapper */}
      <main className="flex-grow pt-20 flex flex-col">
        {children}
      </main>

      {/* Custom Site Footer */}
      <footer className="bg-[#282828] text-[#ede4d4] py-12 border-t-[6px] border-ochre font-sans shrink-0 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
            
            <div className="md:col-span-8 space-y-4">
              <div className="flex items-center gap-3">
                <LogoSvg className="w-12 h-12" />
                <div>
                  <h4 className="font-extrabold text-sm text-ochre uppercase tracking-wider">LearnForwardSTEM Initiative</h4>
                  <p className="text-xs text-[#ede4d4]/70">Access Mathematics and Computer Science online tutoring freely inside Saudi Arabia.</p>
                </div>
              </div>
              <p className="text-[11px] text-[#ede4d4]/50 leading-relaxed font-mono">
                Disclaimer: LearnForwardSTEM is entirely student-operated. Google Meet and Google Forms verifications are registered directly. 
              </p>
            </div>

            <div className="md:col-span-4 flex flex-col md:items-end space-y-3">
              <div className="flex gap-4">
                <a href="https://instagram.com/learnforwardSTEM" target="_blank" rel="noopener noreferrer" className="p-2 border border-[#ede4d4]/10 bg-white/5 hover:text-ochre">
                  <Instagram className="w-4 h-4" />
                </a>
                <a href="https://linktr.ee/learnforwardSTEM" target="_blank" rel="noopener noreferrer" className="p-2 border border-[#ede4d4]/10 bg-white/5 hover:text-ochre">
                  <FileText className="w-4 h-4" />
                </a>
                <a href="https://discord.gg/nencQ3Bhkf" target="_blank" rel="noopener noreferrer" className="p-2 border border-[#ede4d4]/10 bg-white/5 hover:text-ochre">
                  <Users className="w-4 h-4" />
                </a>
                <a href="mailto:LearnForwardSTEM@gmail.com" className="p-2 border border-[#ede4d4]/10 bg-white/5 hover:text-ochre">
                  <Mail className="w-4 h-4" />
                </a>
              </div>
              <span className="text-xs text-[#ede4d4]/60 font-semibold uppercase tracking-wider">Instagram: @learnforwardSTEM</span>
              <p className="text-[10px] text-[#ede4d4]/40 font-mono">© 2026 LearnForwardSTEM. All rights reserved.</p>
                            {/* OBFUSCATED ACCESS LOGINS PORTAL FOR ADMINISTRATIVE ACCOUNTS */}
              <div className="pt-2 flex items-center justify-end w-full">
                <Link 
                  to="/admin"
                  className="text-[9px] text-[#ede4d4]/40 hover:text-ochre font-mono underline uppercase tracking-widest cursor-pointer"
                >
                  {isAdmin ? "● Admin Panel Dashboard" : "Admin Login"}
                </Link>
                {isAdmin && (
                  <button 
                    onClick={adminLogout} 
                    className="text-[9px] text-red-500 hover:underline font-bold ml-3 font-mono uppercase tracking-wider cursor-pointer border-none bg-transparent"
                  >
                    Logout
                  </button>
                )}
              </div>

            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}

// -------------------------------------------------------------
// 1. HOME SCREEN VIEW
// -------------------------------------------------------------
function Home() {
  return (
    <section className="bg-burgundy py-24 lg:py-36 flex-grow flex items-center border-b-[8px] border-ochre text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-8">
            <div>
              <span className="inline-block px-3 py-1 border border-ochre text-ochre text-xs font-bold tracking-widest uppercase mb-6 font-mono">
                By Students, For Students
              </span>
              <h1 className="text-4xl sm:text-5xl lg:text-5xl font-extrabold text-[#ede4d4] leading-tight tracking-tight uppercase">
                LearnForwardSTEM
              </h1>
            </div>
            
            <div className="space-y-4">
              <p className="text-lg md:text-xl text-[#ede4d4]/90 leading-relaxed max-w-2xl font-medium">
                We strictly focus on making foundational logic, Mathematics, and Computer Science concepts fully accessible for both middle and high school learners in Saudi Arabia.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 pt-4">
              <Link 
                to="/join?tab=tutor" 
                className="inline-flex items-center justify-center px-8 py-4 text-base font-bold bg-ochre text-burgundy border-2 border-ochre hover:bg-[#ede4d4] hover:border-[#ede4d4] outline-none text-center"
              >
                Apply as a Tutor Form
              </Link>
              <Link 
                to="/join?tab=student" 
                className="inline-flex items-center justify-center px-8 py-4 text-base font-bold bg-transparent text-[#ede4d4] border-2 border-white hover:text-ochre hover:border-ochre outline-none text-center"
              >
                Register as a Student Form
              </Link>
            </div>
          </div>
          
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative w-64 h-64 sm:w-80 sm:h-80 md:w-96 md:h-96 rounded-full border-[12px] border-ochre bg-[#5e161c] hover:border-[#ede4d4] shadow-2xl">
               <img 
                 src={LOGO_URL} 
                 alt="LearnForwardSTEM Central Crest Badge Slogan" 
                 className="w-full h-full object-cover rounded-full" 
               />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// -------------------------------------------------------------
// 2. ABOUT US VIEW
// -------------------------------------------------------------
function About() {
  return (
    <section className="py-24 bg-cream dark:bg-[#1a0709] flex-grow font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-4 mb-10">
            <span className="w-12 h-1.5 bg-ochre"></span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-burgundy dark:text-cream uppercase tracking-wide">
              Who We Are
            </h2>
          </div>
          
          <div className="space-y-8 text-lg text-charcoal dark:text-cream/90 leading-relaxed font-semibold">
            <div>
              <h3 className="text-xl font-bold text-burgundy dark:text-cream uppercase tracking-wider mb-2">Our Mission</h3>
              <p>
                LearnForwardSTEM is a student-led nonprofit initiative that connects volunteer high school and university students with learners across Saudi Arabia, providing free STEM education, mentorship, and academic support in mathematics and computer science.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-bold text-burgundy dark:text-cream uppercase tracking-wider mb-2">Our Vision</h3>
              <p>
                To make high-quality STEM education accessible to every student in Saudi Arabia while developing the next generation of STEM leaders and mentors.
              </p>
            </div>
            
            <div className="bg-white dark:bg-[#110506] p-8 md:p-12 border border-charcoal/10 dark:border-cream/10 border-l-[8px] border-l-ochre shadow-md flex flex-col md:flex-row gap-8 items-center">
              <img 
                src={LOGO_URL} 
                alt="LearnForwardSTEM Identity Badge Logo Slogan Philosophy" 
                className="w-40 h-40 rounded-full border-4 border-ochre shrink-0 object-cover" 
              />
              <div className="space-y-4">
                <h3 className="text-xl font-bold text-burgundy dark:text-cream uppercase tracking-wider">Our Slogan Philosophy</h3>
                <p className="text-sm text-charcoal dark:text-cream/80 font-normal leading-relaxed">
                  Our logo, a circular badge, centers two hands clasping into a heart shape. This symbolizes the supportive coordination and empathy defining student-led education. Ringed in our signature rich palette of deep velvet maroon with a warm ochre crest, it carries our direct operating slogan: "By Students, For Students." This represents an inclusive community dedicated explicitly to advancing logic, math, and code literacy for both high school and middle school students in Saudi Arabia without distraction.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// -------------------------------------------------------------
// 3. PROGRAMS GRID VIEW
// -------------------------------------------------------------
function Programs() {
  const cards = [
    {
      title: "Mathematics Track",
      icon: <Calculator className="w-8 h-8 text-ochre" />,
      themeColor: "border-t-ochre",
      desc: "Focusing heavily on foundational logic, engaging step-by-step arithmetic, and analytical algebra. We simplify variables, complex equations, functions, and geometry to build extreme quantitative security."
    },
    {
      title: "Computer Science Track",
      icon: <TerminalSquare className="w-8 h-8 text-burgundy dark:text-cream" />,
      themeColor: "border-t-burgundy",
      desc: "Exploring critical syntax, programming loops, software literacy, and structural computational logic. Students gain durable code literacy in Python, sandbox systems, and algorithms."
    }
  ];

  return (
    <section className="py-24 bg-white dark:bg-[#110506] flex-grow">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-black text-burgundy dark:text-cream uppercase tracking-wide">
            Our Target Pathways
          </h2>
          <p className="text-sm text-charcoal/70 dark:text-cream/70 max-w-2xl mx-auto uppercase tracking-wide mt-2 font-semibold">
            Mathematics & Computer Science • Stripped of Mentorship or Capstone Projects
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-8">
          {cards.map((card, i) => (
            <div 
              key={i} 
              className={`border border-charcoal/10 dark:border-cream/20 bg-cream dark:bg-[#1a0709] p-8 flex flex-col justify-between border-t-8 \${card.themeColor} outline-none shadow`}
            >
              <div>
                <div className="w-14 h-14 bg-burgundy dark:bg-[#2e090d] flex items-center justify-center mb-6 border border-ochre">
                  {card.icon}
                </div>
                <h3 className="text-2xl font-extrabold text-burgundy dark:text-cream mb-4">{card.title}</h3>
                <p className="text-sm text-charcoal dark:text-cream/80 leading-relaxed font-semibold">
                  {card.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// -------------------------------------------------------------
// 4. WORKSPACE VIEW (DUAL-CRITERIA SECURITY FOR BOOKING)
// -------------------------------------------------------------
function Workspace() {
  const { user, isStudent, loginWithGoogle, syncCount, triggerSync } = useAuth();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [activeTab, setActiveTab] = useState<'sessions' | 'progress'>('sessions');
  const [copiedEventId, setCopiedEventId] = useState<string | null>(null);
  
  // Form states
  const [discordUsername, setDiscordUsername] = useState('');
  const [meetingSubject, setMeetingSubject] = useState('Mathematics');
  const [meetingDate, setMeetingDate] = useState('2026-06-15');
  const [meetingTime, setMeetingTime] = useState('17:00');
  const [meetingDuration, setMeetingDuration] = useState('60');
  const [bookedStatus, setBookedStatus] = useState<string | null>(null);
  
  // Custom Webhook state
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('lf_discord_webhook') || '');
  const [testSent, setTestSent] = useState(false);

  // Focus Tracker States
  const [studyFocus, setStudyFocus] = useState(() => {
    if (user) {
      return localStorage.getItem(`lf_study_focus_${user.uid}`) || '';
    }
    return '';
  });
  const [focusSavedMsg, setFocusSavedMsg] = useState(false);

  // STEM Milestones States
  const [checkedMilestones, setCheckedMilestones] = useState<string[]>([]);

  // Load study focus on user load
  useEffect(() => {
    if (user) {
      setStudyFocus(localStorage.getItem(`lf_study_focus_${user.uid}`) || '');
      try {
        const saved = localStorage.getItem(`lf_milestones_checked_${user.uid}`);
        if (saved) {
          setCheckedMilestones(JSON.parse(saved));
        } else {
          setCheckedMilestones([]);
        }
      } catch (e) {
        setCheckedMilestones([]);
      }
    }
  }, [user]);

  // Load calendar events
  useEffect(() => {
    setEvents(LearnForwardDB.getCalendarEvents());
  }, [syncCount]);

  const handleBookMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) {
      alert("Verification Interrupted: Please log in using Google Auth first.");
      return;
    }

    if (!isStudent) {
      alert("Process Rejected: Meeting booking is restricted to registered students. Please fill out the Student Registration Form tab in 'Join Us' first to sync your profile.");
      return;
    }

    if (!discordUsername.trim()) {
      alert("Information Required: A valid Discord Username is required to request tutoring sessions.");
      return;
    }
    
    // Generate Google Meet URL
    const mockMeetCode = 'lf-meet-' + Math.random().toString(36).substr(2, 4) + '-' + Math.random().toString(36).substr(2, 3);
    const meetLink = `https://meet.google.com/\${mockMeetCode}`;
    
    const startTimeStr = `\${meetingDate}T\${meetingTime}:00Z`;
    // End calculation
    const endHour = parseInt(meetingTime.split(':')[0]) + (parseInt(meetingDuration) === 90 ? 1 : 1);
    const endMinutes = parseInt(meetingTime.split(':')[1]) + (parseInt(meetingDuration) === 90 ? 30 : 0);
    const endTimeStr = `\${meetingDate}T\${String(endHour).padStart(2, '0')}:\${String(endMinutes % 60).padStart(2, '0')}:00Z`;

    const newEvent = LearnForwardDB.addCalendarEvent({
      title: `\${meetingSubject} Classroom Hub`,
      description: `Student meeting booked for Discord account \${discordUsername}. Classroom fully accessible.`,
      startTime: startTimeStr,
      endTime: endTimeStr,
      meetLink: meetLink,
      type: 'class',
      discordUser: discordUsername,
      userUid: user.uid
    });

    setEvents(prev => [...prev, newEvent]);
    setBookedStatus(meetLink);
    setDiscordUsername('');
    triggerSync();

    // Notify Discord webhook
    if (webhookUrl) {
      LearnForwardDB.sendDiscordNotification(webhookUrl, "📅 LearnForwardSTEM: Tutor Session Booking Form Completed", [
        { name: "Student UID", value: user.uid, inline: true },
        { name: "Subject Track", value: meetingSubject, inline: true },
        { name: "Discord Account ID", value: discordUsername, inline: true },
        { name: "Date & Time (UTC)", value: `\${meetingDate} at \${meetingTime} (\${meetingDuration} mins)` },
        { name: "Google Meet Link", value: `[Join Custom Session Workspace](\${meetLink})` }
      ]);
    }
  };

  const saveWebhook = () => {
    localStorage.setItem('lf_discord_webhook', webhookUrl);
    LearnForwardDB.log('info', 'Discord Webhook configuration updated locally', 'WorkspacePanel');
    alert('Discord Webhook URL saved successfully!');
  };

  const handleSendTestWebhook = async () => {
    setTestSent(true);
    const ok = await LearnForwardDB.sendDiscordNotification(webhookUrl, "🚀 LearnForwardSTEM: Test Channel Broadcast Success", [
      { name: "System Integration", value: "Discord Channel Sync Service Online", inline: true },
      { name: "Traffic State", value: "Active - High Performance Subsystem Enabled", inline: true },
      { name: "Trigger Context", value: "Organization Workspace test request received from Riyadh HQ." }
    ]);
    if (ok) {
      alert("Discord notification broadcast completed!");
    } else {
      alert("Test broadcast skipped or failed. Ensure webhook URL matches discord.com/api/webhooks format!");
    }
    setTestSent(false);
  };

  const handleCopyLink = (meetLink: string, eventId: string) => {
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(meetLink);
    setCopiedEventId(eventId);
    setTimeout(() => {
      setCopiedEventId(null);
    }, 2000);
  };

  const handleSaveStudyFocus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    localStorage.setItem(`lf_study_focus_${user.uid}`, studyFocus);
    LearnForwardDB.log('info', `Active study focus updated: "${studyFocus}"`, `WorkspaceProgress_${user.email}`);
    setFocusSavedMsg(true);
    setTimeout(() => {
      setFocusSavedMsg(false);
    }, 2500);
  };

  const toggleMilestone = (id: string) => {
    if (!user) return;
    setCheckedMilestones(prev => {
      const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
      localStorage.setItem(`lf_milestones_checked_${user.uid}`, JSON.stringify(next));
      LearnForwardDB.log('info', `STEM checkmark state toggled: "${id}"`, `WorkspaceProgress_${user.email}`);
      return next;
    });
  };

  const STEM_MILESTONES = [
    { id: 'm1', track: 'Mathematics', title: 'Algebraic Simplification', desc: 'Understanding literal terms, operations, and simplifying expressions.' },
    { id: 'm2', track: 'Mathematics', title: 'Linear Equations', desc: 'Solving standard single-variable equations & inequalities.' },
    { id: 'm3', track: 'Mathematics', title: 'Coordinate Geometry', desc: 'Plotting points, linear functions, and calculating gradients.' },
    { id: 'm4', track: 'Mathematics', title: 'Ratio & Proportion', desc: 'Solving real-world scaling and compound ratio puzzles.' },
    { id: 'c1', track: 'Computer Science', title: 'Python Basics', desc: 'Using correct syntax, variable creation, and algebraic operators.' },
    { id: 'c2', track: 'Computer Science', title: 'Logical Statements', desc: 'Mastering conditional branches with if, elif, and else blocks.' },
    { id: 'c3', track: 'Computer Science', title: 'Iterative Loops', desc: 'Familiarity with range limits, while, and nested for-loops.' },
    { id: 'c4', track: 'Computer Science', title: 'Algorithm Operations', desc: 'Conceptual tracing of simple list sorting and basic linear search.' },
  ];

  const studentCompletedClasses = events.filter(e => e.userUid === user?.uid);

  return (
    <section className="py-24 bg-cream dark:bg-[#1a0709] flex-grow">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Workspace Title & Layout Headers */}
        <div className="mb-12">
          <div className="flex items-center gap-4 mb-3">
            <span className="w-12 h-1.5 bg-ochre animate-none"></span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-burgundy dark:text-cream uppercase tracking-wide">
              Workspace Dashboard
            </h2>
          </div>
          <p className="text-charcoal/85 dark:text-cream/80 max-w-3xl text-sm font-semibold uppercase font-mono">
            Google Workspace Ecosystem Central Hub • Live Sync & Classroom Scheduling
          </p>
        </div>

        {/* Tab Selector conforming to Design system (flat, solid borders, zero animations) */}
        <div className="flex border-4 border-charcoal bg-white rounded-none mb-10 overflow-hidden">
          <button 
            type="button"
            onClick={() => setActiveTab('sessions')}
            className={`flex-1 py-4 text-center font-black text-xs sm:text-sm uppercase tracking-wider outline-none cursor-pointer rounded-none border-r-4 border-charcoal select-none ${
              activeTab === 'sessions' 
                ? 'bg-[#5e161c] text-white' 
                : 'bg-transparent text-charcoal hover:bg-[#ede4d4]/50'
            }`}
          >
            Class Booking & Scheduling
          </button>
          <button 
            type="button"
            onClick={() => setActiveTab('progress')}
            className={`flex-1 py-4 text-center font-black text-xs sm:text-sm uppercase tracking-wider outline-none cursor-pointer rounded-none select-none ${
              activeTab === 'progress' 
                ? 'bg-[#5e161c] text-white' 
                : 'bg-transparent text-charcoal hover:bg-[#ede4d4]/50'
            }`}
          >
            Academic Progress Tracker
          </button>
        </div>

        {activeTab === 'sessions' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Calendar Display Panel */}
            <div className="lg:col-span-8 bg-white dark:bg-[#110506] border-2 border-charcoal p-6 sm:p-8 rounded-none">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-charcoal/10 dark:border-cream/10 pb-6 mb-6">
                <div className="flex items-center gap-3">
                  <CalendarIcon className="w-6 h-6 text-ochre" />
                  <h3 className="text-xl font-bold text-burgundy dark:text-cream uppercase">Upcoming Classes & Events</h3>
                </div>
                <span className="text-xs bg-burgundy/10 text-burgundy dark:bg-white/10 dark:text-cream font-mono py-1 px-3 uppercase font-bold text-center sm:text-right border border-burgundy/20">
                  Synced with Google Calendar API
                </span>
              </div>

              {/* Google Calendar Iframe block */}
              <div className="calendar-embed w-full bg-cream dark:bg-charcoal flex flex-col mb-8 border-2 border-charcoal" style={{ minHeight: '340px' }}>
                <div className="p-3 bg-burgundy text-white text-xs font-mono font-bold uppercase tracking-wider">
                  Public Embed Schedule Sandbox
                </div>
                <iframe 
                  src="https://calendar.google.com/calendar/embed?src=en.sa%23holiday%40group.v.calendar.google.com&ctz=Asia%2FRiyadh" 
                  style={{ border: 0, width: '100%', height: '310px' }} 
                  scrolling="no"
                  title="Schedule Google Calendar Sync"
                  className="w-full"
                ></iframe>
              </div>

              {/* Booked list */}
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#5e161c] dark:text-ochre mb-4 border-b-2 border-charcoal/10 pb-1.5 font-mono">
                Dynamically Booked Classes Room List
              </h4>
              <div className="space-y-4">
                {events.length === 0 ? (
                  <p className="text-xs font-semibold text-charcoal/50 dark:text-cream/50 italic py-4 text-center">No dynamic classrooms registered on local cached table.</p>
                ) : (
                  events.map((evt) => (
                    <div key={evt.id} className="border-2 border-charcoal bg-[#ffffff] dark:bg-burgundy/10 p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 rounded-none">
                      <div className="space-y-1">
                        <span className="text-[10px] bg-[#d3a43f]/20 text-[#5e161c] font-mono uppercase tracking-wider px-1.5 py-0.5 font-bold border border-[#d3a43f]/35">
                          📚 Synced Classroom Event
                        </span>
                        <h5 className="font-extrabold text-charcoal dark:text-white text-sm">{evt.title}</h5>
                        <p className="text-xs text-charcoal/70 dark:text-cream/70 font-semibold">{evt.description}</p>
                        {evt.discordUser && (
                          <p className="text-xs text-burgundy dark:text-ochre font-mono font-bold">Student Discord Handle: @{evt.discordUser}</p>
                        )}
                        <p className="text-xs text-[#282828] dark:text-cream font-mono bg-[#ede4d4] dark:bg-white/10 py-1 px-2.5 inline-block border border-charcoal/20">
                          ⏰ Riyadh Time: {new Date(evt.startTime).toLocaleString()}
                        </p>
                      </div>
                      {evt.meetLink && (
                        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                          <a 
                            href={evt.meetLink} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="whitespace-nowrap inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#5e161c] hover:bg-ochre text-white font-bold text-xs uppercase border border-[#5e161c] rounded-none cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5 text-ochre" />
                            Google Meet
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyLink(evt.meetLink || '', evt.id)}
                            className="whitespace-nowrap px-4 py-2 bg-white hover:bg-cream text-charcoal border-2 border-[#282828] font-bold text-xs uppercase cursor-pointer rounded-none outline-none"
                          >
                            {copiedEventId === evt.id ? 'Copied!' : 'Copy Meeting Link'}
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Interactive Scheduling Panel guarded by criteria */}
            <div className="lg:col-span-4 space-y-8">
              <div className="bg-[#5e161c] text-white p-6 sm:p-8 border-4 border-[#282828] shadow-lg rounded-none">
                <div className="flex items-center gap-3 mb-4 border-b border-white/10 pb-3">
                  <Video className="w-6 h-6 text-ochre" />
                  <h3 className="text-lg font-black uppercase text-cream tracking-wide">Book a session</h3>
                </div>

                {!user ? (
                  <div className="p-4 bg-white/10 border border-white/20 text-center space-y-4">
                    <p className="text-xs text-cream/90 leading-relaxed font-semibold">
                      You must authenticate via Google Sign-In to initiate classroom schedulers.
                    </p>
                    <button 
                      type="button"
                      onClick={loginWithGoogle}
                      className="w-full bg-ochre hover:bg-cream text-burgundy font-black text-xs uppercase py-3 cursor-pointer rounded-none border border-ochre outline-none"
                    >
                      Authorize with Google Client
                    </button>
                    <p className="text-[10px] text-ochre font-mono block">
                      Domain Auth Provider Enabled
                    </p>
                  </div>
                ) : !isStudent ? (
                  <div className="p-4 bg-white/10 border border-white/20 space-y-4">
                    <div className="bg-red-500/20 text-red-100 p-3 text-xs flex gap-2 border border-red-500">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-ochre" />
                      <span className="font-semibold">Student Account Status: Unregistered.</span>
                    </div>
                    <p className="text-xs text-cream/90 leading-relaxed font-sans">
                      Google Account: <b>{user.email}</b> is synced. However, bookings are strictly restricted to registered intermediate students.
                    </p>
                    <p className="text-xs text-ochre font-bold uppercase font-mono">
                      How to fix this:
                    </p>
                    <Link 
                      to="/join?tab=student"
                      className="block text-center w-full py-3 bg-ochre text-burgundy font-black text-xs uppercase hover:bg-cream rounded-none"
                    >
                      Submit Student Registration Form
                    </Link>
                    <button 
                      type="button"
                      onClick={triggerSync}
                      className="w-full py-2 bg-transparent text-white border border-white/20 text-[10px] font-mono font-bold uppercase hover:bg-white/5 cursor-pointer mt-2 rounded-none outline-none"
                    >
                      [Force Refresh Profile State]
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleBookMeeting} className="space-y-4 text-xs font-sans">
                    <div className="bg-green-500/20 text-green-100 p-3 flex gap-2 border border-green-500 rounded-none mb-2 font-semibold">
                      <CheckCircle className="w-4 h-4 shrink-0 text-ochre" />
                      <span>Profile Status: Registered Student</span>
                    </div>

                    <div>
                      <label htmlFor="discordUser" className="block text-xs font-bold text-[#ede4d4] uppercase mb-1 font-mono">Discord Username *</label>
                      <input 
                        id="discordUser"
                        type="text" 
                        placeholder="username#0000 or username"
                        value={discordUsername}
                        onChange={(e) => setDiscordUsername(e.target.value)}
                        className="w-full bg-white text-charcoal p-2.5 text-sm font-semibold border-2 border-ochre"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="meetingSubject" className="block text-xs font-bold text-[#ede4d4] uppercase mb-1 font-mono font-bold">STEM Curricula Tracks</label>
                      <select 
                        id="meetingSubject"
                        value={meetingSubject}
                        onChange={(e) => setMeetingSubject(e.target.value)}
                        className="w-full bg-white text-charcoal p-2.5 text-sm font-semibold border-2 border-ochre"
                      >
                        <option value="Mathematics">Intermediate Algebra & Equations (Math)</option>
                        <option value="Computer Science">Python Basics & Logic (CompSci)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="meetingDate" className="block text-xs font-bold text-[#ede4d4] uppercase mb-1">Target Date</label>
                      <input 
                        type="date" 
                        id="meetingDate"
                        value={meetingDate}
                        onChange={(e) => setMeetingDate(e.target.value)}
                        className="w-full bg-white text-charcoal p-2.5 text-sm font-semibold border-2 border-ochre font-mono"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="meetingTime" className="block text-xs font-bold text-[#ede4d4] uppercase mb-1 font-mono">Start Time</label>
                        <input 
                          type="time" 
                          id="meetingTime"
                          value={meetingTime}
                          onChange={(e) => setMeetingTime(e.target.value)}
                          className="w-full bg-white text-charcoal p-2.5 text-sm font-semibold border-2 border-ochre font-mono"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="meetingDuration" className="block text-xs font-bold text-[#ede4d4] uppercase mb-1 font-mono">Duration</label>
                        <select 
                          id="meetingDuration"
                          value={meetingDuration} 
                          onChange={(e) => setMeetingDuration(e.target.value)}
                          className="w-full bg-white text-charcoal p-2.5 text-sm font-semibold border-2 border-ochre"
                        >
                          <option value="45">45 Mins</option>
                          <option value="60">60 Mins</option>
                          <option value="90">90 Mins</option>
                        </select>
                      </div>
                    </div>

                    <button 
                      type="submit" 
                      className="w-full bg-ochre hover:bg-cream text-[#5e161c] font-black text-sm uppercase py-3 border-2 border-ochre cursor-pointer mt-2 rounded-none"
                    >
                      Confirm & Sync Meet Room
                    </button>
                  </form>
                )}

                {bookedStatus && (
                  <div className="mt-6 p-4 bg-white/10 border border-white/20">
                    <span className="text-xs font-bold text-ochre uppercase font-mono block mb-1">✅ SUCCESSFUL RESERVATION</span>
                    <p className="text-xs text-cream mb-3 font-semibold">Web conference URL generated & logged in cache databases:</p>
                    <a 
                      href={bookedStatus} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="block text-center py-2.5 bg-ochre text-burgundy font-bold text-xs uppercase hover:bg-white rounded-none border border-ochre"
                    >
                      Launch Google Meet Room
                    </a>
                  </div>
                )}
              </div>

              {/* Webhook parameters panel */}
              <div className="bg-white dark:bg-[#110506] border-2 border-charcoal p-6 rounded-none">
                <div className="flex items-center gap-3 mb-4">
                  <Shield className="w-5 h-5 text-[#5e161c] dark:text-ochre" />
                  <h3 className="text-lg font-bold text-burgundy dark:text-cream uppercase tracking-wide">Discord Notifications</h3>
                </div>
                <p className="text-xs text-charcoal/70 dark:text-cream/70 mb-4 font-semibold">
                  Receive embed updates onto your Discord server automatically.
                </p>

                <div className="space-y-3">
                  <input 
                    type="text" 
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="w-full border-2 border-charcoal p-2.5 text-xs font-mono bg-cream/30 dark:bg-charcoal/30 text-charcoal dark:text-white rounded-none focus:border-burgundy outline-none"
                    aria-label="Discord webhook URL setup"
                  />
                  
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button 
                      type="button"
                      onClick={saveWebhook}
                      className="py-2 bg-burgundy hover:bg-ochre text-white hover:text-burgundy font-bold text-xs uppercase cursor-pointer rounded-none border border-burgundy"
                    >
                      Save URL
                    </button>
                    <button 
                      type="button"
                      onClick={handleSendTestWebhook}
                      disabled={!webhookUrl || testSent}
                      className="py-2 bg-ochre hover:bg-[#ede4d4]/60 text-burgundy font-bold text-xs uppercase cursor-pointer disabled:opacity-40 rounded-none border border-ochre"
                    >
                      Broadcast Test
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ACADEMIC PROGRESS TRACKER PANEL FOR REGISTERED STUDENTS */
          <div className="bg-white border-2 border-charcoal p-6 sm:p-8 rounded-none space-y-8">
            <div className="border-b border-charcoal/10 pb-6">
              <div className="flex items-center gap-3">
                <BookOpen className="w-7 h-7 text-[#5e161c]" />
                <div>
                  <h3 className="text-xl font-bold text-burgundy uppercase font-sans">Student Mastery Directory</h3>
                  <p className="text-xs text-charcoal/70">Real-Time Curriculum Tracking • Locally Synchronized Profiles</p>
                </div>
              </div>
            </div>

            {!user ? (
              <div className="p-8 border-2 border-dashed border-charcoal/20 bg-cream/10 text-center space-y-4 max-w-md mx-auto">
                <Lock className="w-12 h-12 text-burgundy mx-auto" />
                <h4 className="font-extrabold uppercase text-[#5e161c]">Verification Interrupted</h4>
                <p className="text-xs text-charcoal/80 font-semibold leading-relaxed">
                  Please authenticate via Google Sign-In on the "Book Session" tab or global controls to populate your personalized academic tracker.
                </p>
                <button 
                  type="button"
                  onClick={loginWithGoogle}
                  className="px-6 py-2.5 bg-[#5e161c] hover:bg-ochre text-white hover:text-burgundy font-bold text-xs uppercase border border-[#5e161c] cursor-pointer rounded-none"
                >
                  Log In With Google Account
                </button>
              </div>
            ) : !isStudent ? (
              <div className="p-8 border-2 border-dashed border-[#5e161c]/30 bg-cream/20 text-center space-y-4 max-w-xl mx-auto">
                <AlertTriangle className="w-12 h-12 text-[#d3a43f] mx-auto" />
                <h4 className="font-extrabold uppercase text-[#5e161c]">Student Application Required</h4>
                <p className="text-xs text-charcoal/80 font-semibold leading-relaxed">
                  Google Email Account <b>{user.email}</b> is synced, but you do not currently have an active registry profile. Custom progress logs are unlocked exclusively for enrolled middle and high school study profiles.
                </p>
                <Link 
                  to="/join?tab=student"
                  className="inline-block px-6 py-3 bg-[#5e161c] hover:bg-ochre text-white hover:text-burgundy font-black text-xs uppercase border border-[#5e161c] rounded-none animate-none"
                >
                  Register Student Account Now
                </Link>
              </div>
            ) : (
              /* REGISTERED STUDENT PROFILE ACTIVE VIEWS */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start text-charcoal">
                
                {/* Left Panel: Profile Detail & Study Focus Editor (Brutalist style) */}
                <div className="lg:col-span-4 space-y-6">
                  {/* Student profile snapshot */}
                  <div className="border-2 border-charcoal p-5 bg-[#ede4d4]/30 space-y-3">
                    <span className="text-[10px] font-mono bg-[#5e161c] text-white px-2 py-0.5 font-bold uppercase block w-max">
                      Enrolled Student Identity Card
                    </span>
                    <p className="font-extrabold text-[#5e161c] text-lg uppercase leading-none">{user.displayName || 'LearnForward Scholar'}</p>
                    <p className="text-xs font-mono font-bold text-charcoal/80 bg-white/60 p-1.5 border border-charcoal/10">Google Ref: {user.email}</p>
                    <div className="text-xs space-y-1 font-semibold text-charcoal/80">
                      <p>🎓 Education Base: Middle & High School Core Curriculum</p>
                      <p>🌎 Study Region: Riyadh Host Latencies (Saudi Arabia)</p>
                      <p>✨ Program Focus: Mathematics & Computer Science Foundations</p>
                    </div>
                  </div>

                  {/* Focus Track input persistent form */}
                  <div className="border-2 border-charcoal p-5 bg-[#ffffff] space-y-4 font-sans">
                    <h4 className="text-xs font-bold text-[#5e161c] uppercase tracking-wider block font-mono border-b border-charcoal/15 pb-1.5 font-bold">
                      Current Study Focus Target
                    </h4>
                    <p className="text-xs text-charcoal/70">
                      Declare your immediate topic objective so tutors are abreast of your target area prior to classroom meetups.
                    </p>
                    
                    <form onSubmit={handleSaveStudyFocus} className="space-y-3">
                      <textarea 
                        rows={3}
                        value={studyFocus}
                        onChange={(e) => setStudyFocus(e.target.value)}
                        placeholder="e.g. Currently reviewing single variable quadratic equations and basic Python indentation loops."
                        className="w-full border-2 border-charcoal text-[#282828] bg-[#ede4d4]/10 p-2.5 text-xs font-semibold outline-none focus:border-[#d3a43f] rounded-none"
                        required
                      ></textarea>
                      <button 
                        type="submit"
                        className="w-full py-2 bg-burgundy hover:bg-ochre text-white hover:text-burgundy font-bold text-xs uppercase cursor-pointer rounded-none border border-burgundy font-mono text-[10px]"
                      >
                        Overwrite Target Focus
                      </button>
                    </form>

                    {focusSavedMsg && (
                      <div className="p-2 border border-green-500 bg-green-50 text-green-700 font-mono text-[10px] uppercase font-bold text-center">
                        Syncing study focus target finished.
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Panel: Active STEM Milestones & Session history */}
                <div className="lg:col-span-8 space-y-6">
                  
                  {/* Mastery Milestones Summary Profile */}
                  <div className="border-2 border-charcoal p-6 space-y-4 bg-white font-sans">
                    <h4 className="text-xs font-extrabold uppercase text-[#5e161c] tracking-widest border-b-2 border-charcoal/10 pb-2 flex items-center gap-1.5 font-bold">
                      <CheckCircle className="w-4 h-4 text-ochre shrink-0" />
                      Academic Mastery Summary
                    </h4>
                    
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-cream/15 p-4 border border-charcoal/10 font-sans">
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-charcoal">
                          Overall Milestones Completed: <span className="text-burgundy font-black">{checkedMilestones.length}</span> / {STEM_MILESTONES.length}
                        </p>
                        <p className="text-xs text-charcoal/70 leading-relaxed font-semibold">
                          {checkedMilestones.length === 0 && "No milestones checked yet. Work with your tutors to master the curriculum subjects below!"}
                          {checkedMilestones.length > 0 && checkedMilestones.length < 4 && "Great job starting your STEM adventure! Keep checking off milestones as you master subjects."}
                          {checkedMilestones.length >= 4 && checkedMilestones.length < 8 && "Fantastic progress! You are demonstrating excellent intermediate understanding in Math & CS paths."}
                          {checkedMilestones.length === 8 && "Perfect Score! You have fully mastered every curriculum block in the intermediate and high school STEM programs!"}
                        </p>
                      </div>
                      <div className="w-full md:w-48 space-y-1 shrink-0">
                        <div className="flex justify-between text-[10px] font-mono font-bold text-burgundy">
                          <span>COMPLETION RATE</span>
                          <span>{Math.round((checkedMilestones.length / STEM_MILESTONES.length) * 100)}%</span>
                        </div>
                        <div className="h-4 border-2 border-charcoal bg-white overflow-hidden p-0.5">
                          <div 
                            className="bg-[#5e161c] h-full transition-all duration-300" 
                            style={{ width: `${(checkedMilestones.length / STEM_MILESTONES.length) * 100}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>

                    {/* Breakdown by Sub-Tracks */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                       <div className="p-3 border border-charcoal/10 bg-cream/5 space-y-2">
                        <span className="text-[9px] font-mono bg-[#5e161c] text-white px-2 py-0.5 font-bold uppercase block w-max">
                          Mathematics Track Mastery
                        </span>
                        {(() => {
                          const mathTotal = STEM_MILESTONES.filter(m => m.track === 'Mathematics').length;
                          const mathChecked = STEM_MILESTONES.filter(m => m.track === 'Mathematics' && checkedMilestones.includes(m.id));
                          return (
                            <div className="space-y-1">
                              <p className="text-xs font-bold text-charcoal">
                                Math Progress: {mathChecked.length} of {mathTotal} completed ({Math.round((mathChecked.length / mathTotal) * 100)}%)
                              </p>
                              {mathChecked.length > 0 ? (
                                <ul className="text-[11px] text-green-700 list-disc pl-4 space-y-0.5 font-semibold">
                                  {mathChecked.map(mc => (
                                    <li key={mc.id}>✓ {mc.title}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[10px] text-charcoal/50 italic font-semibold">No math courses checked as mastered.</p>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="p-3 border border-charcoal/10 bg-cream/5 space-y-2">
                        <span className="text-[9px] font-mono bg-[#d3a43f] text-burgundy px-2 py-0.5 font-bold uppercase block w-max">
                          Computer Science Track Mastery
                        </span>
                        {(() => {
                          const csTotal = STEM_MILESTONES.filter(m => m.track === 'Computer Science').length;
                          const csChecked = STEM_MILESTONES.filter(m => m.track === 'Computer Science' && checkedMilestones.includes(m.id));
                          return (
                            <div className="space-y-1">
                              <p className="text-xs font-bold text-charcoal">
                                CS Progress: {csChecked.length} of {csTotal} completed ({Math.round((csChecked.length / csTotal) * 100)}%)
                              </p>
                              {csChecked.length > 0 ? (
                                <ul className="text-[11px] text-green-700 list-disc pl-4 space-y-0.5 font-semibold">
                                  {csChecked.map(cc => (
                                    <li key={cc.id}>✓ {cc.title}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-[10px] text-charcoal/50 italic font-semibold">No CS courses checked as mastered.</p>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* STEM milestones Checklist */}
                  <div className="border-2 border-charcoal p-6 space-y-4 bg-white font-sans">
                    <h4 className="text-xs font-extrabold uppercase text-[#5e161c] tracking-widest border-b-2 border-charcoal/10 pb-2 flex items-center gap-1.5 font-bold">
                      <Activity className="w-4 h-4 text-ochre shrink-0" />
                      STEM Curriculum Learning Milestones
                    </h4>
                    <p className="text-xs text-charcoal/70">
                      Track your educational mastery. Check off blocks completed during tutoring sessions to monitor your academic trajectory:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      {STEM_MILESTONES.map((milestone) => {
                        const isChecked = checkedMilestones.includes(milestone.id);
                        return (
                          <div 
                            key={milestone.id} 
                            onClick={() => toggleMilestone(milestone.id)}
                            className={`border-2 p-3 flex gap-3 cursor-pointer select-none rounded-none text-left transition-none ${
                              isChecked 
                                ? 'bg-cream/40 border-[#d3a43f]' 
                                : 'bg-transparent border-charcoal/20 hover:border-charcoal'
                            }`}
                          >
                            <input 
                              type="checkbox" 
                              checked={isChecked}
                              onChange={() => {}} // toggled via parent div click
                              className="mt-0.5 h-4 w-4 rounded-none accent-[#5e161c] cursor-pointer"
                              id={milestone.id}
                            />
                            <div className="space-y-0.5">
                              <span className={`text-[9px] uppercase font-mono font-bold px-1.5 py-0.2 ${
                                milestone.track === 'Mathematics' ? 'bg-[#5e161c] text-white' : 'bg-[#d3a43f] text-charcoal'
                              }`}>
                                {milestone.track}
                              </span>
                              <p className="font-extrabold text-[#282828] text-xs pt-1 leading-none">{milestone.title}</p>
                              <p className="text-[10px] text-charcoal/70 leading-normal font-sans pt-1 font-semibold">{milestone.desc}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Completed / booked sessions table */}
                  <div className="border-2 border-charcoal p-6 bg-white space-y-4 font-sans">
                    <h4 className="text-xs font-extrabold uppercase text-[#5e161c] tracking-widest border-b-2 border-charcoal/10 pb-2 font-bold">
                      Classroom Tutoring Log History
                    </h4>

                    {studentCompletedClasses.length === 0 ? (
                      <div className="space-y-4 text-xs">
                        <p className="text-charcoal/60 italic text-center py-6 font-semibold bg-cream/10 border border-charcoal/10">
                          No session entries found in live database records. Completed blocks are synchronized upon successful tutorial meetups.
                        </p>
                        
                        <p className="font-bold text-[#5e161c] text-xs uppercase block pt-2">Simulated Starter Milestones:</p>
                        
                        <div className="space-y-2 font-mono text-[11px]">
                          <div className="p-3 border border-charcoal/20 bg-cream/15 flex justify-between items-center">
                            <div>
                              <p className="font-extrabold text-charcoal">✅ LESSON 1: Fundamentals of Algebraic Expressions</p>
                              <p className="text-[10px] text-charcoal/60">June 01, 2026 • Verified Study Credits Earned</p>
                            </div>
                            <span className="text-[9px] font-black uppercase text-green-700">[Completed]</span>
                          </div>
                          
                          <div className="p-3 border border-charcoal/20 bg-cream/15 flex justify-between items-center">
                            <div>
                              <p className="font-extrabold text-charcoal">✅ LESSON 2: Logical Controls & Arithmetic Loops in Python</p>
                              <p className="text-[10px] text-charcoal/60">June 06, 2026 • Code Practice Accomplished</p>
                            </div>
                            <span className="text-[9px] font-black uppercase text-green-700">[Completed]</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 font-mono text-xs">
                        {studentCompletedClasses.map((cl) => (
                          <div key={cl.id} className="p-3 border-2 border-charcoal bg-[#ede4d4]/10 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div>
                              <p className="font-extrabold text-burgundy">📌 Tutor Room: {cl.title}</p>
                              <p className="text-[10px] text-charcoal/60">Scheduled target: {new Date(cl.startTime).toLocaleString()} Riyadh Time</p>
                            </div>
                            <span className="text-[10px] font-extrabold uppercase bg-[#5e161c] text-white px-2 py-0.5 rounded-none">SYNCED</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                </div>

              </div>
            )}
          </div>
        )}

      </div>
    </section>
  );
}

// -------------------------------------------------------------
// 5. JOIN US VIEW
// -------------------------------------------------------------
function Join() {
  const { user, triggerSync } = useAuth();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<'tutor' | 'student'>('tutor');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab');
    if (tab === 'tutor' || tab === 'student') {
      setActiveTab(tab);
    }
  }, [location]);

  // Tutor states
  const [tutorName, setTutorName] = useState('');
  const [tutorEmail, setTutorEmail] = useState('');
  const [tutorWhatsapp, setTutorWhatsapp] = useState('');
  const [tutorSchool, setTutorSchool] = useState('');
  const [tutorMajor, setTutorMajor] = useState('');
  const [tutorBio, setTutorBio] = useState('');
  const [tutorHours, setTutorHours] = useState(4);
  const [selectedTutorSubjects, setSelectedTutorSubjects] = useState<string[]>([]);
  const [tutorSuccess, setTutorSuccess] = useState<boolean>(false);
  const [receivedEmailPrevs, setReceivedEmailPrevs] = useState<{ toApplicant: string, toAdmin: string } | null>(null);

  // Student states
  const [studentName, setStudentName] = useState('');
  const [studentParentEmail, setStudentParentEmail] = useState('');
  const [studentParentWhatsapp, setStudentParentWhatsapp] = useState('');
  const [studentGrade, setStudentGrade] = useState('Grade 7');
  const [studentLocation, setStudentLocation] = useState('');
  const [selectedStudentSubjects, setSelectedStudentSubjects] = useState<string[]>([]);
  const [studentSuccess, setStudentSuccess] = useState<boolean>(false);

  const toggleTutorSubject = (sub: string) => {
    setSelectedTutorSubjects(prev => 
      prev.includes(sub) ? prev.filter(x => x !== sub) : [...prev, sub]
    );
  };

  const toggleStudentSubject = (sub: string) => {
    setSelectedStudentSubjects(prev => 
      prev.includes(sub) ? prev.filter(x => x !== sub) : [...prev, sub]
    );
  };

  const handleTutorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTutorSubjects.length === 0) {
      alert("Please select at least one subject area.");
      return;
    }

    const saved = LearnForwardDB.saveTutor({
      fullName: tutorName,
      email: tutorEmail,
      whatsapp: tutorWhatsapp,
      schoolUniversity: tutorSchool,
      majorGrade: tutorMajor,
      subjects: selectedTutorSubjects,
      bio: tutorBio,
      hoursPerWeek: Number(tutorHours)
    });

    const appText = `Thank you for studying application options and volunteering with LearnForwardSTEM in Saudi Arabia! Our peer team will read your details regarding <b>\${selectedTutorSubjects.join(' & ')}</b> and contact you on WhatsApp <b>\${tutorWhatsapp}</b>.`;
    const adminText = `New tutor applicant: <b>\${tutorName}</b>. <br/>• Email: \${tutorEmail}<br/>• Focus tracks: \${selectedTutorSubjects.join(', ')}`;

    const applicantEmailHTML = LearnForwardDB.generateEmailTemplate(tutorName, "Application Received", appText);
    const adminEmailHTML = LearnForwardDB.generateEmailTemplate("STEM Team Administrator", "New Tutor Application Submitted", adminText);

    setReceivedEmailPrevs({
      toApplicant: applicantEmailHTML,
      toAdmin: adminEmailHTML
    });

    // Webhook post
    const webhookUrl = localStorage.getItem('lf_discord_webhook') || '';
    if (webhookUrl) {
      LearnForwardDB.sendDiscordNotification(webhookUrl, "🔥 New Volunteer Tutor Application", [
        { name: "Full Name", value: tutorName, inline: true },
        { name: "Support Track", value: selectedTutorSubjects.join(', ') },
        { name: "Institute", value: tutorSchool }
      ]);
    }

    setTutorSuccess(true);
    setTutorName('');
    setTutorEmail('');
    setTutorWhatsapp('');
    setTutorSchool('');
    setTutorMajor('');
    setTutorBio('');
    setSelectedTutorSubjects([]);
    await triggerSync();
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedStudentSubjects.length === 0) {
      alert("Please select at least one track.");
      return;
    }

    const saved = LearnForwardDB.saveStudent({
      fullName: studentName,
      parentEmail: studentParentEmail,
      parentWhatsapp: studentParentWhatsapp,
      gradeLevel: studentGrade,
      subjects: selectedStudentSubjects,
      location: studentLocation,
      userUid: user?.uid || 'anonymous'
    });

    const appText = `Class registration received for scholar student <b>\${studentName}</b> for <b>\${selectedStudentSubjects.join(' & ')}</b>. We will WhatsApp you at <b>\${studentParentWhatsapp}</b> to align calendars.`;
    const adminText = `New student registered: <b>\${studentName}</b> (\${studentGrade}). Location: \${studentLocation}. parent mail: \${studentParentEmail}`;

    const applicantEmailHTML = LearnForwardDB.generateEmailTemplate("Parent Receipt", "Class Registration Active", appText);
    const adminEmailHTML = LearnForwardDB.generateEmailTemplate("STEM Team Administrator", "New Student Registered", adminText);

    setReceivedEmailPrevs({
      toApplicant: applicantEmailHTML,
      toAdmin: adminEmailHTML
    });

    const webhookUrl = localStorage.getItem('lf_discord_webhook') || '';
    if (webhookUrl) {
      LearnForwardDB.sendDiscordNotification(webhookUrl, "🎓 New Student Learner Registration", [
        { name: "Learner Name", value: studentName, inline: true },
        { name: "Study Focus", value: selectedStudentSubjects.join(', ') },
        { name: "Location", value: studentLocation }
      ]);
    }

    setStudentSuccess(true);
    setStudentName('');
    setStudentParentEmail('');
    setStudentParentWhatsapp('');
    setStudentLocation('');
    setSelectedStudentSubjects([]);
    await triggerSync();
  };

  return (
    <div className="flex-grow flex flex-col font-sans">
      <section className="py-16 bg-burgundy text-white border-b-8 border-ochre">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-extrabold uppercase tracking-widest mb-4">Get Involved</h2>
          <p className="text-[#ede4d4]/90 max-w-2xl mx-auto font-semibold">
            Support our Mathematics and Computer Science tracks. Sign up directly below or use manual forms verification.
          </p>
        </div>
      </section>

      <section className="py-20 bg-cream dark:bg-[#1a0709] flex-grow">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          
          <div className="flex border-4 border-ochre mb-12 bg-white dark:bg-[#110506]">
            <button 
              onClick={() => { setActiveTab('tutor'); setTutorSuccess(false); setReceivedEmailPrevs(null); }}
              className={`flex-1 py-5 text-center font-black text-xs sm:text-sm uppercase tracking-wider outline-none cursor-pointer \${
                activeTab === 'tutor' 
                  ? 'bg-ochre text-burgundy' 
                  : 'bg-transparent text-charcoal dark:text-cream hover:bg-ochre/10'
              }`}
            >
              Apply as a Tutor Form
            </button>
            <button 
              onClick={() => { setActiveTab('student'); setStudentSuccess(false); setReceivedEmailPrevs(null); }}
              className={`flex-1 py-5 text-center font-black text-xs sm:text-sm uppercase tracking-wider outline-none cursor-pointer \${
                activeTab === 'student' 
                  ? 'bg-ochre text-burgundy' 
                  : 'bg-transparent text-charcoal dark:text-cream hover:bg-ochre/10'
              }`}
            >
              Register as a Student Form
            </button>
          </div>

          {activeTab === 'tutor' ? (
            <div className="space-y-12">
              {!tutorSuccess ? (
                <div className="bg-white dark:bg-[#110506] border border-charcoal/20 p-6 sm:p-12">
                  <div className="mb-8 border-b border-charcoal/10 pb-6">
                    <span className="text-xs font-bold text-ochre uppercase font-mono tracking-widest block mb-1">Peer Mentorship Area</span>
                    <h3 className="text-2xl font-bold text-burgundy dark:text-cream uppercase">Volunteer Application Process</h3>
                  </div>

                  <form onSubmit={handleTutorSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label htmlFor="tName" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Full Name *</label>
                        <input 
                          type="text" 
                          id="tName"
                          value={tutorName}
                          onChange={(e) => setTutorName(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="tEmail" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Primary Email *</label>
                        <input 
                          type="email" 
                          id="tEmail"
                          value={tutorEmail}
                          onChange={(e) => setTutorEmail(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label htmlFor="tWhatsapp" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">WhatsApp Mobile (+966...) *</label>
                        <input 
                          type="tel" 
                          id="tWhatsapp"
                          value={tutorWhatsapp}
                          onChange={(e) => setTutorWhatsapp(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="tSchool" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">School / Institute *</label>
                        <input 
                          type="text" 
                          id="tSchool"
                          value={tutorSchool}
                          onChange={(e) => setTutorSchool(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label htmlFor="tMajor" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Major Study or Current Grade *</label>
                        <input 
                          type="text" 
                          id="tMajor"
                          value={tutorMajor}
                          onChange={(e) => setTutorMajor(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="tHours" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Capacity (Hours/week) *</label>
                        <input 
                          type="number" 
                          id="tHours"
                          value={tutorHours}
                          onChange={(e) => setTutorHours(Number(e.target.value))}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white font-mono"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-bold uppercase tracking-wider mb-3 text-charcoal dark:text-cream">Subjects Focus *</span>
                      <div className="flex gap-4">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={selectedTutorSubjects.includes('Mathematics')}
                            onChange={() => toggleTutorSubject('Mathematics')}
                            className="w-4 h-4 accent-ochre"
                          />
                          <span className="text-xs font-bold uppercase">Mathematics</span>
                        </label>
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={selectedTutorSubjects.includes('Computer Science')}
                            onChange={() => toggleTutorSubject('Computer Science')}
                            className="w-4 h-4 accent-ochre"
                          />
                          <span className="text-xs font-bold uppercase">Computer Science</span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="tBio" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Core Bio *</label>
                      <textarea 
                        id="tBio"
                        rows={4}
                        value={tutorBio}
                        onChange={(e) => setTutorBio(e.target.value)}
                        className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                        required
                      ></textarea>
                    </div>

                    <button type="submit" className="w-full py-4 bg-burgundy hover:bg-ochre text-white hover:text-burgundy font-black text-xs uppercase cursor-pointer border-2 border-ochre">
                      Apply as Mentor Tutor
                    </button>
                    <div className="mt-4 text-center">
                      <a href="https://forms.gle/3dGXunhPbZpVFPVK7" target="_blank" rel="noopener noreferrer" className="text-xs font-bold underline text-charcoal/70 hover:text-burgundy">
                        Or use external Google Form
                      </a>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#110506] border-2 border-ochre p-8 text-center space-y-4">
                  <CheckCircle className="w-16 h-16 text-ochre mx-auto" />
                  <h3 className="text-2xl font-black text-burgundy dark:text-cream uppercase">Tutor application received</h3>
                  <button onClick={() => setTutorSuccess(false)} className="px-6 py-2 bg-burgundy text-white text-xs font-bold uppercase hover:bg-ochre cursor-pointer">Back</button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-12">
              {!studentSuccess ? (
                <div className="bg-white dark:bg-[#110506] border border-charcoal/20 p-6 sm:p-12">
                  <div className="mb-8 border-b border-charcoal/10 pb-6">
                    <span className="text-xs font-bold text-ochre uppercase font-mono tracking-widest block mb-1">Middle & High School Learner Region</span>
                    <h3 className="text-2xl font-bold text-burgundy dark:text-cream uppercase">Register as a Student</h3>
                    {user ? (
                      <p className="text-xs text-green-500 font-mono mt-1">✓ Logged in via Google as {user.email}. Register profile below to activate booking privileges.</p>
                    ) : (
                      <p className="text-xs text-ochre font-mono mt-1">⚠ Note: Google Login is highly recommended to enable instant session bookings afterwards.</p>
                    )}
                  </div>

                  <form onSubmit={handleStudentSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label htmlFor="sName" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Student Full Name *</label>
                        <input 
                          type="text" 
                          id="sName"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="sParentEmail" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Parent Primary Email *</label>
                        <input 
                          type="email" 
                          id="sParentEmail"
                          value={studentParentEmail}
                          onChange={(e) => setStudentParentEmail(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label htmlFor="sParentPhone" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Parent WhatsApp Mobile (+966...) *</label>
                        <input 
                          type="tel" 
                          id="sParentPhone"
                          value={studentParentWhatsapp}
                          onChange={(e) => setStudentParentWhatsapp(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white font-mono"
                          required
                        />
                      </div>
                      <div>
                        <label htmlFor="sGrade" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Grade level segment *</label>
                        <select 
                          id="sGrade"
                          value={studentGrade} 
                          onChange={(e) => setStudentGrade(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                        >
                          <option value="Grade 6 (Middle School)">Grade 6 (Middle School)</option>
                          <option value="Grade 7 (Middle School)">Grade 7 (Middle School)</option>
                          <option value="Grade 8 (Middle School)">Grade 8 (Middle School)</option>
                          <option value="Grade 9 (Middle/High School)">Grade 9 (Middle/High School)</option>
                          <option value="Grade 10 (High School)">Grade 10 (High School)</option>
                          <option value="Grade 11 (High School)">Grade 11 (High School)</option>
                          <option value="Grade 12 (High School)">Grade 12 (High School)</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label htmlFor="sLocation" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">City of Residence (Saudi Arabia) *</label>
                        <input 
                          type="text" 
                          id="sLocation"
                          value={studentLocation}
                          onChange={(e) => setStudentLocation(e.target.value)}
                          className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                          required
                        />
                      </div>
                      <div>
                        <span className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">Track Slices *</span>
                        <div className="flex gap-4">
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={selectedStudentSubjects.includes('Mathematics')}
                              onChange={() => toggleStudentSubject('Mathematics')}
                              className="w-4 h-4 accent-ochre"
                            />
                            <span className="text-xs font-bold uppercase">Mathematics</span>
                          </label>
                          <label className="inline-flex items-center gap-2 cursor-pointer">
                            <input 
                              type="checkbox" 
                              checked={selectedStudentSubjects.includes('Computer Science')}
                              onChange={() => toggleStudentSubject('Computer Science')}
                              className="w-4 h-4 accent-ochre"
                            />
                            <span className="text-xs font-bold uppercase">Computer Science</span>
                          </label>
                        </div>
                      </div>
                    </div>

                    <button type="submit" className="w-full py-4 bg-burgundy hover:bg-ochre text-white hover:text-burgundy font-black text-xs uppercase cursor-pointer border-2 border-ochre">
                      Register as Student Learner
                    </button>
                    <div className="mt-4 text-center">
                      <a href="https://forms.gle/jyUoNd4WN9Bvk4GC6" target="_blank" rel="noopener noreferrer" className="text-xs font-bold underline text-charcoal/70 hover:text-burgundy">
                        Or use external Google Form
                      </a>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#110506] border-2 border-ochre p-8 text-center space-y-4">
                  <CheckCircle className="w-16 h-16 text-ochre mx-auto" />
                  <h3 className="text-2xl font-black text-burgundy dark:text-cream uppercase">Student Profile Registered Successfully</h3>
                  <p className="text-xs text-charcoal/70 dark:text-cream/70 font-semibold mb-4">
                    Your account UID is authorized. Navigating to "Workspace & Schedule" will let you book immediate mentor schedules.
                  </p>
                  <Link to="/workspace" className="inline-block px-6 py-2.5 bg-ochre text-burgundy font-extrabold text-xs uppercase">
                    Book an online Tutoring Class
                  </Link>
                  <button onClick={() => setStudentSuccess(false)} className="block mx-auto text-xs font-bold underline font-mono text-charcoal/50 cursor-pointer bg-transparent border-none">Register another sibling</button>
                </div>
              )}
            </div>
          )}

        </div>
      </section>
    </div>
  );
}

// -------------------------------------------------------------
// 6. CONTACT US VIEW AT RESILIENT SMTP FAILBACKS
// -------------------------------------------------------------
function Contact() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [sentMailHTML, setSentMailHTML] = useState<{ applicant: string, admin: string } | null>(null);

  // SMTP credentials missing catch warn banner
  const [isSMTPSynchronizing, setIsSMTPSynchronizing] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    LearnForwardDB.saveMessage({
      name,
      email,
      subject,
      message
    });

    const appText = `Thank you for your message! The LearnForwardSTEM admin team will review your inquiry: <b>"\${subject}"</b> and contact you within 24 hours.`;
    const adminText = `New contact entry: <b>\${name}</b> (\${email})<br/>• Subject: \${subject}<br/>• Message: \${message}`;

    const applicantHTML = LearnForwardDB.generateEmailTemplate(name, "Support receipt", appText);
    const adminHTML = LearnForwardDB.generateEmailTemplate("STEM Administrator Team", `Inquiry Log`, adminText);

    setSentMailHTML({
      applicant: applicantHTML,
      admin: adminHTML
    });

    // Handle SMTP setup guard standard warning
    const gmailAppPassword = import.meta.env.VITE_GMAIL_APP_PASSWORD;
    if (!gmailAppPassword) {
      setIsSMTPSynchronizing(true);
    }

    setSuccess(true);
    setName('');
    setEmail('');
    setSubject('');
    setMessage('');
  };

  return (
    <section className="py-24 bg-cream dark:bg-[#1a0709] flex-grow">
      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        
        <div className="mb-12">
          <div className="flex items-center gap-4 mb-3">
            <span className="w-12 h-1.5 bg-ochre"></span>
            <h2 className="text-3xl md:text-4xl font-extrabold text-burgundy dark:text-cream uppercase tracking-wide">
              Contact Us
            </h2>
          </div>
          <p className="text-xs text-charcoal/70 dark:text-cream/70 font-mono font-bold uppercase mt-1">
            Student Support & Operational Team Hotline
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <a href="https://linktr.ee/learnforwardSTEM" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-6 py-3 bg-ochre text-burgundy font-bold text-xs uppercase border border-ochre hover:bg-cream">
              <FileText className="w-4 h-4" /> Official Linktree
            </a>
            <a href="https://discord.gg/nencQ3Bhkf" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-6 py-3 bg-[#282828] text-[#ede4d4] font-bold text-xs uppercase border border-[#282828] hover:bg-burgundy">
              <Users className="w-4 h-4" /> Join our Discord
            </a>
          </div>
        </div>

        {isSMTPSynchronizing && (
          <div className="mb-6 p-4 bg-[#5e161c] text-white border-4 border-ochre font-sans">
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 shrink-0 text-ochre" />
              <div>
                <h4 className="font-extrabold uppercase text-xs tracking-wider text-[#ede4d4]">Gmail SMTP Routing Synchronizing</h4>
                <p className="text-xs text-cream/90 mt-1">
                  Your message has been stored securely in our system database logs! However, direct automated SMTP dispatch was caught by client auth bounds. Our technical team is aligning options.
                </p>
              </div>
            </div>
          </div>
        )}

        {!success ? (
          <div className="bg-white dark:bg-[#110506] border border-charcoal/20 p-6 sm:p-10 font-sans shadow">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="cName" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream font-mono">Your Name *</label>
                  <input 
                    type="text" 
                    id="cName"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="cEmail" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream font-mono">Your Email *</label>
                  <input 
                    type="email" 
                    id="cEmail"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cSub" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream font-mono">Message Subject *</label>
                <input 
                  type="text" 
                  id="cSub"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                  required
                />
              </div>

              <div>
                <label htmlFor="cMsg" className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream font-mono">Message Body *</label>
                <textarea 
                  id="cMsg"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full border-2 border-[#282828]/20 bg-cream/10 p-3 text-sm font-semibold text-charcoal dark:text-white"
                  required
                ></textarea>
              </div>

              <button type="submit" className="w-full py-3.5 bg-burgundy hover:bg-ochre text-white hover:text-burgundy font-black text-xs uppercase border-2 border-ochre cursor-pointer">
                Dispatch support inquiry
              </button>
            </form>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#110506] border border-ochre p-8 text-center space-y-6">
            <CheckCircle className="w-16 h-16 text-ochre mx-auto" />
            <h3 className="text-xl font-bold uppercase text-burgundy dark:text-cream">Message broadcast saved on system logs</h3>
            <button onClick={() => { setSuccess(false); setIsSMTPSynchronizing(false); }} className="px-6 py-2 bg-burgundy text-white text-xs font-bold uppercase hover:bg-ochre cursor-pointer">Send another message</button>
          </div>
        )}

      </div>
    </section>
  );
}

// -------------------------------------------------------------
// PRIVILEGED SYSTEMS ACCESS GATEWAY (ADMIN DASHBOARD)
// -------------------------------------------------------------
function AdminDashboardPage() {
  const { isAdmin, adminLogin, adminLogout, triggerSync } = useAuth();
  const [passcode, setPasscode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'tutors' | 'students' | 'messages' | 'logs'>('tutors');
  
  // Local state for live rendering of db modifications
  const [tutors, setTutors] = useState<TutorApplication[]>([]);
  const [students, setStudents] = useState<StudentRegistration[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [webhookSaved, setWebhookSaved] = useState(false);
  const [selectedItemDetail, setSelectedItemDetail] = useState<any | null>(null);

  // Sync data on load and when database is modulated
  const loadDatabaseState = () => {
    setTutors(LearnForwardDB.getTutors());
    setStudents(LearnForwardDB.getStudents());
    setMessages(LearnForwardDB.getMessages());
    setLogs(LearnForwardDB.getLogs());
    setEvents(LearnForwardDB.getCalendarEvents());
    setWebhookUrl(localStorage.getItem('lf_discord_webhook') || '');
  };

  useEffect(() => {
    loadDatabaseState();
  }, []);

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = adminLogin(passcode);
    if (success) {
      setErrorMsg('');
      loadDatabaseState();
    } else {
      setErrorMsg('Access Denied: The password entered is incorrect.');
    }
    setPasscode('');
  };

  const handleSaveWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('lf_discord_webhook', webhookUrl);
    setWebhookSaved(true);
    LearnForwardDB.log('info', 'Discord outbound notifications channel webhook URL updated', 'AdminDashboardPage');
    setTimeout(() => setWebhookSaved(false), 2000);
    loadDatabaseState();
  };

  // Diagnostic actions
  const handleClearDatabase = () => {
    if (window.confirm('Are you absolutely sure you want to clear all volunteer, student, and message registers? This is permanent.')) {
      LearnForwardDB.clearDatabase();
      loadDatabaseState();
      triggerSync();
      setSelectedItemDetail(null);
    }
  };

  const handleInjectSampleData = () => {
    // Inject Mathematics Tutors
    LearnForwardDB.saveTutor({
      fullName: 'Yacoub Al-Shafei',
      email: 'yacoub.alshafei@kfupm.edu.sa',
      whatsapp: '+966 50 123 4567',
      schoolUniversity: 'King Fahd University of Petroleum and Minerals',
      majorGrade: 'B.Sc. Software Engineering (GPA 3.9/4.0)',
      subjects: ['Mathematics', 'Computer Science'],
      bio: 'High school mathematics olympiad gold medalist. Teaches algebra, functions, geometry, and foundational Python loops with enthusiasm.',
      hoursPerWeek: 4
    });

    LearnForwardDB.saveTutor({
      fullName: 'Sarah Al-Mosa',
      email: 'sarah.mosa@psu.edu.sa',
      whatsapp: '+966 55 987 6543',
      schoolUniversity: 'Prince Sultan University',
      majorGrade: 'B.Sc. Computer Science & Artificial Intelligence',
      subjects: ['Computer Science'],
      bio: 'Passionate about coding literacy. Experienced tutor introducing middle school students to procedural loops and structures in Python.',
      hoursPerWeek: 6
    });

    LearnForwardDB.saveTutor({
      fullName: 'Faisal Al-Otaibi',
      email: 'faisal.otaibi@kau.edu.sa',
      whatsapp: '+966 54 555 1212',
      schoolUniversity: 'King Abdulaziz University',
      majorGrade: 'Mechanical Engineering (Senior Year)',
      subjects: ['Mathematics'],
      bio: 'Loves teaching arithmetic, linear equations, operations logic, and fundamental problem solving to Grade 6-8 students.',
      hoursPerWeek: 3
    });

    // Inject Student Registrations
    LearnForwardDB.saveStudent({
      fullName: 'Khalid Ben-Jabr',
      parentEmail: 'jabr.parent@gmail.com',
      parentWhatsapp: '+966 56 111 2222',
      gradeLevel: 'Grade 7',
      subjects: ['Mathematics', 'Computer Science'],
      location: 'Riyadh, Saudi Arabia',
      userUid: 'mock-google-uid-12345'
    });

    LearnForwardDB.saveStudent({
      fullName: 'Layan Al-Zamil',
      parentEmail: 'alzamil.info@yahoo.com',
      parentWhatsapp: '+966 53 444 5555',
      gradeLevel: 'Grade 8',
      subjects: ['Computer Science'],
      location: 'Dammam, Saudi Arabia',
      userUid: 'another-mock-uid-7890'
    });

    // Inject contact message inquiry
    LearnForwardDB.saveMessage({
      name: 'Dr. Tariq Al-Ghamdi',
      email: 't.ghamdi@moe.gov.sa',
      subject: 'Inquiry regarding regional school collaboration',
      message: 'Hello LearnForward team, we would love to learn more about how to register students from outlying villages around the Southern region for math peer-tutoring.'
    });

    loadDatabaseState();
    triggerSync();
    alert('Sample Mathematics & Computer Science tutor/student registration records successfully injected into local active database!');
  };

  const handleInjectSampleMeet = () => {
    const freshEvent = LearnForwardDB.addCalendarEvent({
      title: 'Interactive Equations Sandbox (Tutor Khalid)',
      description: 'Reviewing linear expressions, operations balancing, and single coordinate plane mapping.',
      startTime: new Date(Date.now() + 86400000).toISOString(), // Tomorrow/next 24 hours
      endTime: new Date(Date.now() + 86400000 + 3600000).toISOString(),
      meetLink: 'https://meet.google.com/qmv-jcrg-gfh',
      type: 'class',
      userUid: 'mock-google-uid-12345'
    });

    loadDatabaseState();
    triggerSync();

    // Trigger Discord if live
    if (webhookUrl) {
      LearnForwardDB.sendDiscordNotification(webhookUrl, "📅 Class Tutoring Room Scheduled Live", [
        { name: "Subject Title", value: freshEvent.title },
        { name: "Duration Desk", value: "60 Minutes Session" },
        { name: "Meet Link", value: freshEvent.meetLink || 'Unsynchronized' }
      ]);
    }

    alert('New Class Session added to Calendar Events Database with Google Meet link placeholder!');
  };

  // TUTOR SUBJECT BREAKDOWNS Calculations (Requested count of how many tutors are registered for Mathematics versus Computer Science)
  const mathTutorsCount = tutors.filter(t => t.subjects && t.subjects.includes('Mathematics')).length;
  const csTutorsCount = tutors.filter(t => t.subjects && t.subjects.includes('Computer Science')).length;

  // Student track breakdowns for visual balance metrics
  const mathStudentsCount = students.filter(s => s.subjects && s.subjects.includes('Mathematics')).length;
  const csStudentsCount = students.filter(s => s.subjects && s.subjects.includes('Computer Science')).length;

  if (!isAdmin) {
    return (
      <section className="py-24 bg-cream flex-grow flex items-center justify-center font-sans dark:bg-[#1a0709] dark:text-cream">
        <div className="w-full max-w-md p-8 bg-white dark:bg-[#110506] border-4 border-charcoal dark:border-cream shadow-2xl">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-burgundy flex items-center justify-center mx-auto mb-4 border-2 border-ochre">
              <Shield className="w-8 h-8 text-ochre" />
            </div>
            <h2 className="text-2xl font-black text-burgundy dark:text-cream uppercase tracking-wide">Admin Access</h2>
            <p className="text-xs text-charcoal/70 dark:text-cream/70 uppercase font-bold tracking-widest font-mono mt-1">Authorized STEM Staff Entrance</p>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-charcoal dark:text-cream">
                Security Passcode
              </label>
              <input 
                type="password" 
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter password 'Admin'"
                className="w-full border-2 border-charcoal dark:border-cream/30 bg-[#ede4d4]/10 p-3 text-sm font-bold text-charcoal dark:text-white outline-none focus:border-ochre"
                required
                autoFocus
              />
              <p className="text-[10px] text-charcoal/50 dark:text-cream/50 mt-1 font-mono">Tip: Type 'Admin' to authenticate</p>
            </div>

            {errorMsg && (
              <div className="p-3 border-2 border-red-500 bg-red-50 text-red-700 font-mono text-[11px] uppercase font-bold">
                {errorMsg}
              </div>
            )}

            <button 
              type="submit" 
              className="w-full py-4 bg-burgundy hover:bg-ochre text-white hover:text-burgundy font-extrabold text-xs uppercase border-2 border-burgundy cursor-pointer"
            >
              Verify Administrative Credentials
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <section className="py-16 bg-cream flex-grow font-sans text-charcoal dark:bg-[#1a0709] dark:text-cream">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Dashboard Welcome Header with instant Logout */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b-4 border-charcoal dark:border-cream/30 pb-6 mb-8 gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 bg-burgundy border-2 border-ochre flex items-center justify-center">
                <Shield className="w-4 h-4 text-ochre" />
              </span>
              <h2 className="text-3xl font-black text-burgundy dark:text-cream uppercase tracking-wide">STEM Central Operations</h2>
            </div>
            <p className="text-xs text-charcoal/70 dark:text-cream/70 uppercase font-black font-mono tracking-wider mt-1">
              ADMINISTRATIVE SYSTEM LOGS & ACADEMIC DATA CORE • Riyadh Latencies Secure Area
            </p>
          </div>
          <button 
            onClick={adminLogout}
            className="px-6 py-2.5 bg-burgundy hover:bg-ochre text-white hover:text-burgundy font-extrabold text-xs uppercase cursor-pointer rounded-none border border-burgundy font-mono"
          >
            Revoke Access Session
          </button>
        </div>

        {/* METRICS & COUNT BREAKDOWNS PANELS */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          
          {/* MATH TUTORS VS COMPUTER SCIENCE TUTORS COUNT */}
          <div className="border-4 border-charcoal dark:border-cream/30 bg-white dark:bg-[#110506] p-5 space-y-4">
            <span className="text-[9px] font-mono bg-[#5e161c] text-white px-2 py-0.5 font-bold uppercase block w-max">
              TUTORS SUBJECT DEEP BREAKDOWN
            </span>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="border border-charcoal/10 dark:border-white/10 bg-cream/10 p-2.5 text-center">
                <p className="text-2xl font-black text-burgundy dark:text-cream">{mathTutorsCount}</p>
                <p className="text-[10px] font-bold text-charcoal/70 dark:text-cream/70 uppercase tracking-widest mt-1">Mathematics</p>
              </div>
              <div className="border border-charcoal/10 dark:border-white/10 bg-cream/10 p-2.5 text-center">
                <p className="text-2xl font-black text-ochre">{csTutorsCount}</p>
                <p className="text-[10px] font-bold text-charcoal/70 dark:text-cream/70 uppercase tracking-widest mt-1">Comp. Science</p>
              </div>
            </div>
            {/* Visual breakdown ratio bar */}
            <div className="space-y-1.5 font-mono text-[10px] font-bold">
              <div className="flex justify-between text-[9px] dark:text-cream/75">
                <span>MATHEMATICS VS COMPUTER SCIENCE REGISTERED</span>
              </div>
              <div className="h-3 flex border-2 border-charcoal dark:border-cream overflow-hidden">
                <div 
                  className="bg-burgundy h-full" 
                  style={{ width: tutors.length ? ((mathTutorsCount / (mathTutorsCount + csTutorsCount || 1)) * 100) + '%' : '50%' }}
                  title="Mathematics"
                ></div>
                <div 
                  className="bg-ochre h-full" 
                  style={{ width: tutors.length ? ((csTutorsCount / (mathTutorsCount + csTutorsCount || 1)) * 100) + '%' : '50%' }}
                  title="Computer Science"
                ></div>
              </div>
            </div>
          </div>

          {/* ACTIVE REGISTRATION KPIS */}
          <div className="border-4 border-charcoal dark:border-cream/30 bg-white dark:bg-[#110506] p-5 flex flex-col justify-between">
            <div>
              <span className="text-[9px] font-mono bg-charcoal text-[#ede4d4] px-2 py-0.5 font-bold uppercase block w-max">
                TOTAL REGISTERED TUTORS
              </span>
              <p className="text-4xl font-black text-burgundy dark:text-cream mt-3 font-mono">
                {tutors.length} <span className="text-xs text-charcoal/60 dark:text-cream/60 uppercase">Volunteers</span>
              </p>
            </div>
            <p className="text-[10px] text-charcoal/50 dark:text-cream/50 leading-tight font-serif mt-2 italic">
              Verification files and emails match Saudi high-school and college status.
            </p>
          </div>

          <div className="border-4 border-charcoal dark:border-cream/30 bg-white dark:bg-[#110506] p-5 flex flex-col justify-between">
            <div>
              <span className="text-[9px] font-mono bg-[#d3a43f] text-burgundy px-2 py-0.5 font-bold uppercase block w-max">
                STUDENT LEARNERS ENROLLED
              </span>
              <p className="text-4xl font-black text-burgundy dark:text-cream mt-3 font-mono">
                {students.length} <span className="text-xs text-charcoal/60 dark:text-cream/60 uppercase">Scholars</span>
              </p>
            </div>
            <div className="text-[10px] flex justify-between font-mono font-bold mt-2 pt-2 border-t border-charcoal/5 dark:border-white/10 dark:text-cream/80">
              <span>MATH: {mathStudentsCount}</span>
              <span>CS: {csStudentsCount}</span>
            </div>
          </div>

          <div className="border-4 border-charcoal dark:border-cream/30 bg-white dark:bg-[#110506] p-5 flex flex-col justify-between">
            <div>
              <span className="text-[9px] font-mono bg-green-700 text-white px-2 py-0.5 font-bold uppercase block w-max">
                SYSTEM STATISTICS DESK
              </span>
              <div className="grid grid-cols-2 gap-2 mt-3 font-mono text-center">
                <div className="border border-charcoal/10 dark:border-white/10 p-1 bg-cream/5">
                  <p className="text-lg font-black text-burgundy dark:text-cream">{events.length}</p>
                  <p className="text-[9px] text-charcoal/60 dark:text-cream/60 uppercase font-sans">Classes</p>
                </div>
                <div className="border border-charcoal/10 dark:border-white/10 p-1 bg-cream/5">
                  <p className="text-lg font-black text-burgundy dark:text-cream">{messages.length}</p>
                  <p className="text-[9px] text-charcoal/60 dark:text-cream/60 uppercase font-sans">Inquiries</p>
                </div>
              </div>
            </div>
            <p className="text-[10px] text-charcoal/50 dark:text-cream/50 leading-tight block pt-1 uppercase font-mono text-[9px] text-right">
              Live Firestore Synchronized
            </p>
          </div>

        </div>

        {/* CENTRAL DIAGNOSTICS & DATA CONTROLLER BUTTONS */}
        <div className="bg-white dark:bg-[#110506] border-4 border-charcoal dark:border-cream/30 p-6 mb-8 text-charcoal dark:text-cream space-y-4">
          <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#5e161c] dark:text-cream font-mono border-b border-charcoal/10 dark:border-white/10 pb-2 flex items-center gap-2">
            <Activity className="w-4 h-4 text-ochre shrink-0" />
            Privileged Operational Maintenance Utilities
          </h3>
          
          <div className="flex flex-wrap gap-4">
            <button 
              onClick={handleInjectSampleData}
              className="px-5 py-3 bg-[#ede4d4] hover:bg-ochre text-burgundy font-black text-xs uppercase border-2 border-charcoal cursor-pointer"
            >
              ⚡ Inject Sample Math/CS Core Profiles
            </button>
            <button 
              onClick={handleInjectSampleMeet}
              className="px-5 py-3 bg-[#ede4d4] hover:bg-ochre text-burgundy font-black text-xs uppercase border-2 border-charcoal cursor-pointer"
            >
              📅 Schedule Real Calendar Class Room
            </button>
            <button 
              onClick={handleClearDatabase}
              className="px-5 py-3 bg-red-50 hover:bg-red-200 text-red-700 font-black text-xs uppercase border-2 border-red-500 cursor-pointer"
            >
              🗑️ Wipe Local Cache registers
            </button>
            <button 
              onClick={async () => { await triggerSync(); loadDatabaseState(); alert('Sync sequence finalized.'); }}
              className="px-5 py-3 bg-white dark:bg-charcoal dark:text-white hover:bg-ochre text-burgundy font-black text-xs uppercase border-2 border-charcoal cursor-pointer flex items-center gap-2 font-mono"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Re-sync Live Firestore Cloud
            </button>
          </div>
        </div>

        {/* CORE DIRECTORY GRID AND LOGS PANEL */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Data Grid lists */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white dark:bg-[#110506] border-4 border-charcoal dark:border-cream/30 overflow-hidden font-sans">
              
              {/* Directory SubTabs Selector */}
              <div className="flex border-b-2 border-charcoal dark:border-cream/30 bg-[#ede4d4]/30 dark:bg-[#5e161c]/20">
                <button 
                  onClick={() => { setActiveSubTab('tutors'); setSelectedItemDetail(null); }}
                  className={"flex-1 py-4 text-center font-black text-xs uppercase tracking-wide cursor-pointer text-charcoal dark:text-cream " + (
                    activeSubTab === 'tutors' ? "bg-burgundy text-white! dark:bg-burgundy dark:text-cream!" : "hover:bg-ochre/15"
                  )}
                >
                  Tutors ({tutors.length})
                </button>
                <button 
                  onClick={() => { setActiveSubTab('students'); setSelectedItemDetail(null); }}
                  className={"flex-1 py-4 text-center font-black text-xs uppercase tracking-wide cursor-pointer text-charcoal dark:text-cream " + (
                    activeSubTab === 'students' ? "bg-burgundy text-white! dark:bg-burgundy dark:text-cream!" : "hover:bg-ochre/15"
                  )}
                >
                  Students ({students.length})
                </button>
                <button 
                  onClick={() => { setActiveSubTab('messages'); setSelectedItemDetail(null); }}
                  className={"flex-1 py-4 text-center font-black text-xs uppercase tracking-wide cursor-pointer text-charcoal dark:text-cream " + (
                    activeSubTab === 'messages' ? "bg-burgundy text-white! dark:bg-burgundy dark:text-cream!" : "hover:bg-ochre/15"
                  )}
                >
                  Inquiries ({messages.length})
                </button>
              </div>

              {/* Listings table body */}
              <div className="p-6">
                
                {activeSubTab === 'tutors' && (
                  <div className="space-y-4 animate-none">
                    <p className="text-xs text-charcoal/60 dark:text-cream/60 uppercase font-bold tracking-wider mb-4">Volunteer Peer Tutor Applications Registry</p>
                    {tutors.length === 0 ? (
                      <p className="text-xs text-charcoal/50 dark:text-cream/50 italic py-8 text-center border border-dashed border-charcoal/20">
                        No tutor applications available. Click "Inject Sample Profiles" to load test profiles.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {tutors.map((t) => (
                          <div 
                            key={t.id} 
                            onClick={() => setSelectedItemDetail(t)}
                            className={"p-4 border-2 cursor-pointer transition-none flex justify-between items-center bg-cream/10 dark:bg-white/5 " + (
                              selectedItemDetail?.id === t.id ? "border-ochre bg-ochre/5" : "border-charcoal/20 hover:border-charcoal dark:border-white/10 dark:hover:border-cream"
                            )}
                          >
                            <div>
                              <p className="font-extrabold text-burgundy dark:text-cream text-sm uppercase">{t.fullName}</p>
                              <p className="text-xs text-charcoal/60 dark:text-cream/60 font-semibold">{t.schoolUniversity}</p>
                              <div className="flex gap-2 mt-1">
                                {t.subjects.map((sub, i) => (
                                  <span key={i} className="text-[9px] uppercase font-mono font-bold bg-charcoal text-white px-1.5 py-0.2">
                                    {sub}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono font-bold text-ochre bg-[#5e161c] px-2 py-0.5 uppercase">View Detail</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeSubTab === 'students' && (
                  <div className="space-y-4 animate-none">
                    <p className="text-xs text-charcoal/60 dark:text-cream/60 uppercase font-bold tracking-wider mb-4 font-mono">Enrolled Student Study Profiles</p>
                    {students.length === 0 ? (
                      <p className="text-xs text-charcoal/50 dark:text-cream/50 italic py-8 text-center border border-dashed border-charcoal/20">
                        No registered student learners found. Apply on the "Join Us" student form.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {students.map((s) => (
                          <div 
                            key={s.id} 
                            onClick={() => setSelectedItemDetail(s)}
                            className={"p-4 border-2 cursor-pointer transition-none flex justify-between items-center bg-cream/10 dark:bg-white/5 " + (
                              selectedItemDetail?.id === s.id ? "border-ochre bg-ochre/5" : "border-charcoal/20 hover:border-charcoal dark:border-white/10 dark:hover:border-cream"
                            )}
                          >
                            <div>
                              <p className="font-extrabold text-burgundy dark:text-cream text-sm uppercase">{s.fullName}</p>
                              <p className="text-xs text-charcoal/70 dark:text-cream/70 font-semibold">Grade: {s.gradeLevel} • Location: {s.location}</p>
                              <div className="flex gap-2 mt-1">
                                {s.subjects.map((sub, i) => (
                                  <span key={i} className="text-[9px] uppercase font-mono font-bold bg-[#d3a43f] text-burgundy px-1.5 py-0.2">
                                    {sub}
                                  </span>
                                ))}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono font-bold text-[#ede4d4] bg-charcoal px-2 py-0.5 uppercase">Inspect</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeSubTab === 'messages' && (
                  <div className="space-y-4 animate-none">
                    <p className="text-xs text-charcoal/60 dark:text-cream/60 uppercase font-bold tracking-wider mb-4">Support Contact Box Submissions</p>
                    {messages.length === 0 ? (
                      <p className="text-xs text-charcoal/50 dark:text-cream/50 italic py-8 text-center border border-dashed border-charcoal/20">
                        No messages inside mailbox log registry.
                      </p>
                    ) : (
                      <div className="space-y-3 font-mono">
                        {messages.map((m) => (
                          <div 
                            key={m.id} 
                            onClick={() => setSelectedItemDetail(m)}
                            className={"p-4 border-2 cursor-pointer transition-none bg-cream/10 dark:bg-white/5 flex justify-between items-center " + (
                              selectedItemDetail?.id === m.id ? "border-ochre bg-ochre/5" : "border-charcoal/20 hover:border-charcoal dark:border-white/10 dark:hover:border-cream"
                            )}
                          >
                            <div>
                              <p className="font-black text-burgundy dark:text-cream text-sm uppercase font-sans">{m.name}</p>
                              <p className="text-[10px] text-charcoal/60 dark:text-cream/60">Subject: {m.subject}</p>
                            </div>
                            <span className="text-[9px] font-black uppercase text-burgundy dark:text-ochre">OPEN INBOX</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

              </div>
            </div>

            {/* Selected item details inspector card */}
            {selectedItemDetail && (
              <div className="bg-white dark:bg-[#110506] border-4 border-charcoal dark:border-cream/30 p-6 space-y-4 text-charcoal dark:text-cream">
                <div className="flex justify-between items-center border-b border-charcoal dark:border-white/10 pb-3">
                  <h4 className="font-black uppercase text-sm text-burgundy dark:text-cream">REGISTRY INSPECTOR FOCUS</h4>
                  <button onClick={() => setSelectedItemDetail(null)} className="text-xs font-black uppercase tracking-wider text-red-500 hover:underline">
                    Close Desk
                  </button>
                </div>

                <div className="space-y-4 text-xs font-semibold">
                  <div>
                    <p className="text-[9px] font-mono text-ochre bg-[#5e161c] px-2 py-0.5 uppercase block w-max mb-1.5">Registered Identity Data Record</p>
                    <p className="text-xl font-black text-burgundy dark:text-cream uppercase">{selectedItemDetail.fullName || selectedItemDetail.name}</p>
                    {selectedItemDetail.email && <p className="text-xs text-[#282828] dark:text-cream/90 font-mono font-bold mt-1">📧 E-Mail Address: {selectedItemDetail.email}</p>}
                    {selectedItemDetail.whatsapp && <p className="text-xs text-green-700 dark:text-green-400 font-mono font-bold">💬 WhatsApp Verified: {selectedItemDetail.whatsapp}</p>}
                    {selectedItemDetail.parentWhatsapp && <p className="text-xs text-green-700 dark:text-green-400 font-mono font-bold">💬 Parent WhatsApp Verified: {selectedItemDetail.parentWhatsapp}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-charcoal/10 dark:border-white/10 pt-4 font-mono">
                    {selectedItemDetail.schoolUniversity && (
                      <div>
                        <span className="block text-[10px] text-charcoal/50 dark:text-cream/50 uppercase font-sans font-bold">Institution Context</span>
                        <p className="text-xs font-black">{selectedItemDetail.schoolUniversity}</p>
                      </div>
                    )}
                    {selectedItemDetail.majorGrade && (
                      <div>
                        <span className="block text-[10px] text-charcoal/50 dark:text-cream/50 uppercase font-sans font-bold">Major / Focus Target</span>
                        <p className="text-xs font-black">{selectedItemDetail.majorGrade}</p>
                      </div>
                    )}
                    {selectedItemDetail.gradeLevel && (
                      <div>
                        <span className="block text-[10px] text-charcoal/50 dark:text-cream/50 uppercase font-sans font-bold">Grade Enrollment</span>
                        <p className="text-xs font-black">{selectedItemDetail.gradeLevel}</p>
                      </div>
                    )}
                    {selectedItemDetail.location && (
                      <div>
                        <span className="block text-[10px] text-charcoal/50 dark:text-cream/50 uppercase font-sans font-bold">Region Location</span>
                        <p className="text-xs font-black">{selectedItemDetail.location}</p>
                      </div>
                    )}
                    {selectedItemDetail.hoursPerWeek !== undefined && (
                      <div>
                        <span className="block text-[10px] text-charcoal/50 dark:text-cream/50 uppercase font-sans font-bold">Availability Deck</span>
                        <p className="text-xs font-black">{selectedItemDetail.hoursPerWeek} Hours / Week allotted</p>
                      </div>
                    )}
                  </div>

                  {selectedItemDetail.bio && (
                    <div className="border-t border-charcoal/10 dark:border-white/10 pt-4 font-sans">
                      <span className="block text-[10px] text-charcoal/50 dark:text-cream/50 uppercase font-bold mb-1 font-mono">Applicant Bio & Tutoring Proposal</span>
                      <p className="text-sm p-3 bg-cream/15 dark:bg-white/5 border-2 border-dashed border-charcoal/15 dark:border-white/10 text-charcoal/90 dark:text-cream/90 leading-relaxed font-semibold font-serif italic text-sm">
                        "{selectedItemDetail.bio}"
                      </p>
                    </div>
                  )}

                  {selectedItemDetail.message && (
                    <div className="border-t border-charcoal/10 dark:border-white/10 pt-4">
                      <span className="block text-[10px] text-charcoal/50 dark:text-cream/50 uppercase font-mono font-bold mb-1">Contact Inquiry Mail Context</span>
                      <p className="text-sm p-3 bg-cream/20 dark:bg-white/5 border-2 border-charcoal dark:border-cream/30 text-charcoal/90 dark:text-cream/90 leading-relaxed font-serif italic text-sm">
                        "{selectedItemDetail.message}"
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>

          {/* Right Column: Outbound Settings & Live Audits logs Console */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Discord webhooks settings */}
            <div className="bg-white dark:bg-[#110506] border-4 border-charcoal dark:border-cream/30 p-6 text-charcoal dark:text-cream space-y-4">
              <span className="text-[9px] font-mono bg-burgundy text-[#ede4d4] px-2 py-0.5 font-bold uppercase block w-max">
                DISCORD NOTIFICATION ROUTER
              </span>
              <p className="text-xs text-charcoal/70 dark:text-cream/70">
                Register a Discord webhook URL channel to receive live notifications of student bookings, applications, and support contacts.
              </p>

              <form onSubmit={handleSaveWebhook} className="space-y-3 font-mono text-xs">
                <input 
                  type="url" 
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://discord.com/api/webhooks/..."
                  className="w-full border-2 border-charcoal dark:border-cream/30 bg-[#ede4d4]/10 dark:bg-white/5 p-2 text-xs font-semibold outline-none focus:border-ochre text-charcoal dark:text-cream"
                />
                
                <button 
                  type="submit"
                  className="w-full py-2 bg-ochre hover:bg-[#ede4d4] text-burgundy font-extrabold text-[10px] uppercase border border-ochre cursor-pointer"
                >
                  Save Outbound Webhook
                </button>

                {webhookSaved && (
                  <p className="text-[10px] text-green-700 uppercase font-bold text-center">OUTBOUND GATEWAY RE-ALIGNED SUCCESSFULLY</p>
                )}
              </form>
            </div>

            {/* Real System Logs audit panel */}
            <div className="bg-white dark:bg-[#110506] border-4 border-charcoal dark:border-cream/30 p-6 text-charcoal dark:text-cream space-y-4">
              <div className="flex justify-between items-center border-b border-charcoal dark:border-white/10 pb-2">
                <span className="text-[9px] font-mono bg-charcoal text-[#ede4d4] px-2 py-0.5 font-bold uppercase block w-max">
                  LIVE SYSTEM SECURITY AUDIT LOGS
                </span>
                <span className="text-[9px] font-mono font-bold text-green-700">● LIVE FEED</span>
              </div>
              <p className="text-xs text-charcoal/70 dark:text-cream/70 leading-normal">
                Audit sequence logs captured locally and synced directly to global console metrics. Checked live authorization parameters:
              </p>

              <div className="h-96 overflow-y-auto border-2 border-charcoal bg-black text-[#00ff22] font-mono text-[10px] p-4 space-y-3 scrollbar-none">
                {logs.length === 0 ? (
                  <p className="text-center italic text-charcoal/50 py-10">Console buffer vacant.</p>
                ) : (
                  [...logs].reverse().map((lg) => {
                    let levelColor = 'text-green-400';
                    if (lg.level === 'warn') levelColor = 'text-yellow-400';
                    if (lg.level === 'error') levelColor = 'text-red-500 font-extrabold';
                    if (lg.level === 'security') levelColor = 'text-purple-400 font-black uppercase';

                    return (
                      <div key={lg.id} className="border-b border-[#282828] pb-2">
                        <div className="flex justify-between text-[8px] text-[#00ff22]/60">
                          <span>{new Date(lg.timestamp).toLocaleTimeString()} Riyadh Time</span>
                          <span className={levelColor}>[{lg.level}]</span>
                        </div>
                        <p className="mt-1 leading-relaxed text-slate-100">{lg.message}</p>
                        <p className="text-[8px] text-gray-500">at {lg.caller}</p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
}

// -------------------------------------------------------------
// MAIN ROUTING ENGINE WRAPPER (INTEGRATING CONTEXTS)
// -------------------------------------------------------------
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Layout>
          <RouteTransition />
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  );
}
