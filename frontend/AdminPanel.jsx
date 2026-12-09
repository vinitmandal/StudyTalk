import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  ChevronDown,
  CircleAlert,
  GraduationCap,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  UserCircle,
  UsersRound,
  X,
} from "lucide-react";
import {
  adminApiRequest,
  clearAdminSession,
  getAdminSession,
  saveAdminSession,
} from "./api.js";

const adminSections = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "colleges", label: "College directory", icon: Building2 },
  { id: "applications", label: "Applications", icon: ShieldCheck, badge: "Soon" },
  { id: "students", label: "Verified students", icon: UsersRound, badge: "Soon" },
  { id: "profile", label: "Admin profile", icon: UserCircle },
];

let formRowSequence = 0;
const createRowKey = (prefix) => `${prefix}-${++formRowSequence}`;

function initialThemeMode() {
  const savedTheme = window.localStorage.getItem("studytalk.theme");
  return savedTheme === "light" || savedTheme === "dark" ? savedTheme : "system";
}

function newCollegeForm(college) {
  const courses = (college?.courses || []).map((course) => ({
    key: `course-${course.id}`,
    id: course.id,
    name: course.name,
    active: course.active,
  }));
  return {
    officialName: college?.officialName || "",
    shortName: college?.shortName || "",
    state: college?.state || "",
    city: college?.city || "",
    officialWebsite: college?.officialWebsite || "",
    active: college?.active ?? true,
    courses,
    departments: (college?.departments || []).map((department) => ({
      key: `department-${department.id}`,
      id: department.id,
      courseKey: courses.find((course) => course.id === department.courseId)?.key || "",
      name: department.name,
      active: department.active,
    })),
  };
}

function collegePayload(form, persistedCourses = null) {
  return {
    officialName: form.officialName.trim(),
    shortName: form.shortName.trim(),
    state: form.state.trim(),
    city: form.city.trim(),
    officialWebsite: form.officialWebsite.trim() || null,
    active: form.active,
    courses: form.courses.map((course) => ({
      id: course.id ?? null,
      name: course.name.trim(),
      active: course.active,
    })),
    departments: form.departments.map((department) => {
      const selectedCourse = form.courses.find((course) => course.key === department.courseKey);
      const persistedCourse = persistedCourses?.find(
        (course) => course.name === selectedCourse?.name.trim(),
      );
      if (persistedCourses && selectedCourse && !persistedCourse) {
        throw new Error(`Could not resolve the saved course "${selectedCourse.name}" for its department.`);
      }
      return {
        id: department.id ?? null,
        courseId: persistedCourse ? persistedCourse.id : null,
        name: department.name.trim(),
        active: department.active,
      };
    }),
  };
}

function validateCollegeForm(form) {
  if ([form.officialName, form.shortName, form.state, form.city].some((value) => !value.trim())) {
    return "Complete the college name, short name, state, and city.";
  }
  if (form.courses.some((course) => !course.name.trim())) {
    return "Every course needs a name.";
  }
  if (form.departments.some((department) => !department.name.trim())) {
    return "Every department needs a name.";
  }
  const courseNames = form.courses.map((course) => course.name.trim().toLocaleLowerCase());
  if (new Set(courseNames).size !== courseNames.length) {
    return "Course names must be unique within a college.";
  }
  return "";
}

export default function AdminPanel() {
  const [adminSession, setAdminSession] = useState(() => getAdminSession());
  const [themeMode, setThemeMode] = useState(initialThemeMode);
  const [systemLightMode, setSystemLightMode] = useState(
    () => window.matchMedia("(prefers-color-scheme: light)").matches,
  );
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const isLoginPage = path === "/admin/login";
  const isDashboardPage = path === "/admin/dashboard";
  const lightMode = themeMode === "light" || (themeMode === "system" && systemLightMode);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const updateSystemTheme = () => setSystemLightMode(media.matches);
    media.addEventListener?.("change", updateSystemTheme);
    return () => media.removeEventListener?.("change", updateSystemTheme);
  }, []);

  useEffect(() => {
    const handleExpiredAdminSession = () => setAdminSession(null);
    window.addEventListener("studytalk:admin-session-expired", handleExpiredAdminSession);
    return () => window.removeEventListener("studytalk:admin-session-expired", handleExpiredAdminSession);
  }, []);

  useEffect(() => {
    if (adminSession && isLoginPage) {
      window.location.replace("/admin/dashboard");
    } else if (!adminSession && isDashboardPage) {
      window.location.replace("/admin/login");
    } else if (!isLoginPage && !isDashboardPage) {
      window.location.replace("/admin/login");
    }
  }, [adminSession, isDashboardPage, isLoginPage]);

  useEffect(() => {
    if (!adminSession) return undefined;
    const timeout = window.setTimeout(() => {
      clearAdminSession();
      setAdminSession(null);
      window.location.replace("/admin/login");
    }, Math.max(0, adminSession.expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [adminSession]);

  function changeTheme(nextMode) {
    setThemeMode(nextMode);
    window.localStorage.setItem("studytalk.theme", nextMode);
  }

  function signOut() {
    clearAdminSession();
    setAdminSession(null);
    window.location.replace("/admin/login");
  }

  return (
    <div className={`studytalk st-admin-theme ${lightMode ? "light-mode" : ""}`}>
      {isDashboardPage && adminSession ? (
        <AdminDashboard
          adminSession={adminSession}
          lightMode={lightMode}
          onThemeChange={changeTheme}
          onSignOut={signOut}
        />
      ) : (
        <AdminLogin
          lightMode={lightMode}
          onThemeChange={changeTheme}
          onAuthenticated={setAdminSession}
        />
      )}
    </div>
  );
}

function ThemeButton({ lightMode, onClick }) {
  return (
    <button
      className="admin-theme-button"
      type="button"
      onClick={onClick}
      aria-label={`Switch to ${lightMode ? "dark" : "light"} theme`}
      title={`Switch to ${lightMode ? "dark" : "light"} theme`}
    >
      {lightMode ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
}

function AdminLogin({ lightMode, onThemeChange, onAuthenticated }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submitLogin(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await adminApiRequest("/api/admin/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const session = saveAdminSession(response);
      onAuthenticated(session);
      window.location.replace("/admin/dashboard");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="admin-login-page">
      <header className="admin-login-header">
        <a className="admin-brand" href="/" aria-label="StudyTalk home">
          <span className="admin-brand-mark"><GraduationCap size={21} /></span>
          <span>Study<span>Talk</span></span>
          <small>Central Admin</small>
        </a>
        <div className="admin-login-header-actions">
          <ThemeButton
            lightMode={lightMode}
            onClick={() => onThemeChange(lightMode ? "dark" : "light")}
          />
          <a className="admin-back-link" href="/">
            <ArrowLeft size={16} /> Student site
          </a>
        </div>
      </header>

      <div className="admin-login-layout">
        <section className="admin-login-intro">
          <span className="admin-eyebrow"><ShieldCheck size={15} /> CENTRAL ADMINISTRATION</span>
          <h1>One central place to support the StudyTalk community.</h1>
          <p>
            Manage the approved college directory and oversee verification workflows
            from a secure administration workspace.
          </p>
          <div className="admin-login-assurance">
            <span><LockKeyhole size={18} /></span>
            <div><b>Restricted access</b><small>Sign in with your Central Admin credentials.</small></div>
          </div>
        </section>

        <form className="admin-login-card" onSubmit={submitLogin}>
          <div className="admin-login-card-heading">
            <span className="admin-login-icon"><ShieldCheck size={21} /></span>
            <span className="admin-eyebrow">ADMIN ACCESS</span>
            <h2>Welcome back</h2>
            <p>Enter your Central StudyTalk Admin credentials.</p>
          </div>

          {error && <div className="admin-alert is-error" role="alert"><CircleAlert size={18} />{error}</div>}

          <label className="admin-field">
            <span>Email address</span>
            <span className="admin-input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                type="email"
                name="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="admin@studytalk.org"
                required
                maxLength={254}
              />
            </span>
          </label>

          <label className="admin-field">
            <span>Password</span>
            <span className="admin-input-wrap">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                required
                maxLength={72}
              />
            </span>
          </label>

          <button className="admin-primary-button admin-login-submit" type="submit" disabled={submitting}>
            {submitting ? <><LoaderCircle className="admin-spinner" size={18} /> Signing in</> : <>Sign in securely <ArrowRight size={17} /></>}
          </button>
          <p className="admin-login-note"><LockKeyhole size={14} /> Admin access is provisioned securely. There is no public admin registration.</p>
        </form>
      </div>

      <footer className="admin-login-footer">
        <span>© {new Date().getFullYear()} StudyTalk</span>
        <span>Central administration portal</span>
      </footer>
    </section>
  );
}

function AdminDashboard({ adminSession, lightMode, onThemeChange, onSignOut }) {
  const [section, setSection] = useState("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [colleges, setColleges] = useState([]);
  const [loadingColleges, setLoadingColleges] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);
  const [changingCollegeId, setChangingCollegeId] = useState(null);

  const loadColleges = useCallback(async () => {
    setLoadingColleges(true);
    setLoadError("");
    try {
      const result = await adminApiRequest("/api/admin/colleges", { session: adminSession });
      setColleges(result);
    } catch (requestError) {
      setLoadError(requestError.message);
    } finally {
      setLoadingColleges(false);
    }
  }, [adminSession]);

  useEffect(() => {
    void loadColleges();
  }, [loadColleges]);

  const activeCollegeCount = useMemo(
    () => colleges.filter((college) => college.active).length,
    [colleges],
  );
  const inactiveCollegeCount = colleges.length - activeCollegeCount;
  const filteredColleges = useMemo(() => {
    const normalizedQuery = search.trim().toLocaleLowerCase();
    if (!normalizedQuery) return colleges;
    return colleges.filter((college) => [
      college.officialName,
      college.shortName,
      college.city,
      college.state,
    ].some((value) => value?.toLocaleLowerCase().includes(normalizedQuery)));
  }, [colleges, search]);

  function setCurrentSection(nextSection) {
    setSection(nextSection);
    setMobileMenuOpen(false);
    setNotice("");
    setActionError("");
  }

  function replaceCollege(updatedCollege) {
    setColleges((current) => {
      const exists = current.some((college) => college.id === updatedCollege.id);
      return exists
        ? current.map((college) => (college.id === updatedCollege.id ? updatedCollege : college))
        : [...current, updatedCollege].sort((a, b) => a.officialName.localeCompare(b.officialName));
    });
  }

  async function changeCollegeStatus(college) {
    if (college.active && !window.confirm(
      `Deactivate ${college.officialName}? Students will no longer be able to select it.`,
    )) {
      return;
    }
    setActionError("");
    setNotice("");
    setChangingCollegeId(college.id);
    try {
      const action = college.active ? "deactivate" : "activate";
      const result = await adminApiRequest(`/api/admin/colleges/${college.id}/${action}`, {
        session: adminSession,
        method: "POST",
      });
      replaceCollege(result);
      setNotice(`${result.officialName} was ${result.active ? "activated" : "deactivated"}.`);
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setChangingCollegeId(null);
    }
  }

  async function saveCollege(event) {
    event.preventDefault();
    if (!editor) return;
    const validationMessage = validateCollegeForm(editor.form);
    if (validationMessage) {
      setActionError(validationMessage);
      return;
    }
    const existingCollege = colleges.find((college) => college.id === editor.id);
    if (existingCollege?.active && !editor.form.active
      && !window.confirm(`Deactivate ${existingCollege.officialName}? Students will no longer be able to select it.`)) {
      return;
    }

    setSaving(true);
    setActionError("");
    setNotice("");
    let firstSave = null;
    const initialPayload = collegePayload(editor.form);
    try {
      firstSave = await adminApiRequest(
        editor.id ? `/api/admin/colleges/${editor.id}` : "/api/admin/colleges",
        {
          session: adminSession,
          method: editor.id ? "PATCH" : "POST",
          body: JSON.stringify(initialPayload),
        },
      );

      const hasCourseLinks = editor.form.departments.some((department) => department.courseKey);
      let savedCollege = firstSave;
      if (hasCourseLinks) {
        savedCollege = await adminApiRequest(`/api/admin/colleges/${firstSave.id}`, {
          session: adminSession,
          method: "PATCH",
          body: JSON.stringify(collegePayload(editor.form, firstSave.courses)),
        });
      }

      replaceCollege(savedCollege);
      setNotice(`${savedCollege.officialName} was ${editor.id ? "updated" : "added"}.`);
      setEditor(null);
    } catch (requestError) {
      if (firstSave) {
        replaceCollege(firstSave);
        setEditor((current) => current && !current.id
          ? { ...current, id: firstSave.id }
          : current);
        setActionError(
          `The college was saved, but course associations may be incomplete. ${requestError.message}`,
        );
      } else {
        setActionError(requestError.message);
      }
    } finally {
      setSaving(false);
    }
  }

  function openEditor(college = null) {
    setActionError("");
    setNotice("");
    setEditor({ id: college?.id ?? null, form: newCollegeForm(college) });
  }

  const admin = adminSession.admin || {};

  return (
    <div className="admin-dashboard">
      <aside className={`admin-sidebar ${mobileMenuOpen ? "is-open" : ""}`}>
        <div className="admin-sidebar-top">
          <a className="admin-brand" href="/admin/dashboard">
            <span className="admin-brand-mark"><GraduationCap size={20} /></span>
            <span>Study<span>Talk</span><small>Central Admin</small></span>
          </a>
          <button
            type="button"
            className="admin-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close admin navigation" : "Open admin navigation"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>

        <div className="admin-workspace-label">WORKSPACE</div>
        <nav className="admin-nav" aria-label="Admin navigation">
          {adminSections.map(({ id, label, icon: Icon, badge }) => (
            <button
              className={`admin-nav-item ${section === id ? "is-active" : ""}`}
              type="button"
              key={id}
              onClick={() => setCurrentSection(id)}
              aria-current={section === id ? "page" : undefined}
            >
              <Icon size={18} />
              <span>{label}</span>
              {badge && <small>{badge}</small>}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-user">
            <span className="admin-avatar"><ShieldCheck size={17} /></span>
            <span className="admin-sidebar-user-info">
              <b>{admin.displayName || "Central Admin"}</b>
              <small>Central administrator</small>
            </span>
            <button type="button" className="admin-icon-button" onClick={onSignOut} aria-label="Sign out">
              <LogOut size={17} />
            </button>
          </div>
          <a className="admin-student-link" href="/">Return to StudyTalk <ArrowRight size={14} /></a>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-topbar-kicker">STUDYTALK ADMINISTRATION</span>
            <h1>{adminSections.find((item) => item.id === section)?.label}</h1>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-secure-pill"><span /> Secure admin session</span>
            <ThemeButton
              lightMode={lightMode}
              onClick={() => onThemeChange(lightMode ? "dark" : "light")}
            />
            <button className="admin-topbar-profile" type="button" onClick={() => setCurrentSection("profile")}>
              <span className="admin-avatar"><ShieldCheck size={16} /></span>
              <span>{admin.displayName || "Admin"}</span>
              <ChevronDown size={15} />
            </button>
            <button className="admin-signout-button" type="button" onClick={onSignOut}>
              <LogOut size={16} /><span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="admin-content">
          {actionError && !editor && <div className="admin-alert is-error admin-page-alert" role="alert"><CircleAlert size={18} />{actionError}</div>}
          {notice && <div className="admin-alert is-success admin-page-alert" role="status"><Check size={18} />{notice}</div>}

          {section === "overview" && (
            <OverviewSection
              admin={admin}
              colleges={colleges}
              activeCount={activeCollegeCount}
              inactiveCount={inactiveCollegeCount}
              loading={loadingColleges}
              error={loadError}
              onRetry={loadColleges}
              onOpenColleges={() => setCurrentSection("colleges")}
            />
          )}
          {section === "colleges" && (
            <CollegeSection
              colleges={filteredColleges}
              totalCount={colleges.length}
              search={search}
              onSearch={setSearch}
              loading={loadingColleges}
              error={loadError}
              onRetry={loadColleges}
              onAdd={() => openEditor()}
              onEdit={openEditor}
              onToggleStatus={changeCollegeStatus}
              changingCollegeId={changingCollegeId}
            />
          )}
          {section === "applications" && (
            <UnavailableSection
              icon={ShieldCheck}
              title="Student applications"
              description="Application review will appear here when the verification application API is available."
            />
          )}
          {section === "students" && (
            <UnavailableSection
              icon={UsersRound}
              title="Verified students"
              description="Verified student management is not available in the current backend yet."
            />
          )}
          {section === "profile" && <AdminProfileSection admin={admin} />}
        </main>
      </div>

      {editor && (
        <CollegeEditor
          editor={editor}
          setEditor={setEditor}
          saving={saving}
          error={actionError}
          onClose={() => {
            if (!saving) {
              setEditor(null);
              setActionError("");
            }
          }}
          onSave={saveCollege}
        />
      )}
    </div>
  );
}

function OverviewSection({ admin, colleges, activeCount, inactiveCount, loading, error, onRetry, onOpenColleges }) {
  const recentColleges = [...colleges]
    .sort((a, b) => b.id - a.id)
    .slice(0, 4);

  return (
    <section className="admin-overview">
      <div className="admin-welcome-banner">
        <div>
          <span className="admin-eyebrow">CENTRAL ADMIN OVERVIEW</span>
          <h2>Good to see you, {admin.displayName?.split(" ")[0] || "Admin"}.</h2>
          <p>Manage StudyTalk’s centralized college directory from one secure workspace.</p>
        </div>
        <div className="admin-welcome-art"><Building2 size={33} /><span>Central<br />directory</span></div>
      </div>

      {error ? (
        <div className="admin-empty-state admin-data-error">
          <span><CircleAlert size={22} /></span>
          <h3>College data could not be loaded</h3>
          <p>{error}</p>
          <button className="admin-secondary-button" type="button" onClick={onRetry}><RefreshCw size={16} /> Try again</button>
        </div>
      ) : (
        <>
          <div className="admin-stat-grid">
            <StatCard icon={Building2} label="Colleges in directory" value={loading ? "—" : colleges.length} description="All managed institutions" />
            <StatCard icon={Check} label="Active colleges" value={loading ? "—" : activeCount} description="Available for student selection" tone="green" />
            <StatCard icon={CircleAlert} label="Inactive colleges" value={loading ? "—" : inactiveCount} description="Currently hidden from students" tone="amber" />
          </div>

          <div className="admin-overview-grid">
            <section className="admin-panel-card admin-recent-colleges">
              <div className="admin-panel-heading">
                <div><span className="admin-eyebrow">DIRECTORY</span><h3>Recently added colleges</h3></div>
                <button className="admin-text-button" type="button" onClick={onOpenColleges}>View directory <ArrowRight size={15} /></button>
              </div>
              {loading ? <LoadingLine label="Loading colleges" /> : recentColleges.length ? (
                <div className="admin-recent-list">
                  {recentColleges.map((college) => (
                    <div className="admin-recent-item" key={college.id}>
                      <span className="admin-college-mark"><Building2 size={17} /></span>
                      <span className="admin-recent-name"><b>{college.officialName}</b><small>{college.shortName} · {college.city}, {college.state}</small></span>
                      <span className={`admin-status ${college.active ? "is-active" : "is-inactive"}`}>{college.active ? "Active" : "Inactive"}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="admin-inline-empty"><Building2 size={20} /><span>No colleges have been added yet.</span></div>
              )}
            </section>

            <section className="admin-panel-card admin-coming-card">
              <span className="admin-coming-icon"><ShieldCheck size={20} /></span>
              <span className="admin-eyebrow">VERIFICATION WORKFLOW</span>
              <h3>Applications are a future phase</h3>
              <p>Student applications and verification are not available in the current backend. No application data is shown here.</p>
              <span className="admin-future-label">Not available yet</span>
            </section>
          </div>
        </>
      )}
    </section>
  );
}

function StatCard({ icon: Icon, label, value, description, tone = "blue" }) {
  return (
    <article className={`admin-stat-card tone-${tone}`}>
      <span className="admin-stat-icon"><Icon size={19} /></span>
      <span className="admin-stat-label">{label}</span>
      <strong>{value}</strong>
      <small>{description}</small>
    </article>
  );
}

function CollegeSection({
  colleges,
  totalCount,
  search,
  onSearch,
  loading,
  error,
  onRetry,
  onAdd,
  onEdit,
  onToggleStatus,
  changingCollegeId,
}) {
  return (
    <section className="admin-college-section">
      <div className="admin-section-intro">
        <div>
          <span className="admin-eyebrow">CENTRAL DIRECTORY</span>
          <h2>College management</h2>
          <p>Only active colleges are offered during student registration.</p>
        </div>
        <button className="admin-primary-button" type="button" onClick={onAdd}><Plus size={17} /> Add college</button>
      </div>

      <div className="admin-directory-toolbar">
        <div className="admin-search">
          <Search size={17} />
          <input
            type="search"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search colleges, short names or locations"
            aria-label="Search college directory"
          />
        </div>
        <span className="admin-result-count">{loading ? "Loading" : `${colleges.length} of ${totalCount} colleges`}</span>
      </div>

      {error && totalCount > 0 && (
        <div className="admin-alert is-error" role="alert"><CircleAlert size={18} />{error}<button type="button" onClick={onRetry}>Retry</button></div>
      )}

      {loading ? (
        <div className="admin-panel-card admin-loading-card"><LoadingLine label="Loading college directory" /></div>
      ) : error && totalCount === 0 ? (
        <div className="admin-empty-state admin-data-error">
          <span><CircleAlert size={22} /></span>
          <h3>College directory could not be loaded</h3>
          <p>{error}</p>
          <button className="admin-secondary-button" type="button" onClick={onRetry}><RefreshCw size={16} /> Try again</button>
        </div>
      ) : colleges.length ? (
        <div className="admin-college-grid">
          {colleges.map((college) => (
            <article className="admin-college-card" key={college.id}>
              <div className="admin-college-card-top">
                <span className="admin-college-mark"><Building2 size={20} /></span>
                <span className={`admin-status ${college.active ? "is-active" : "is-inactive"}`}>
                  <span />{college.active ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="admin-college-title">
                <span>{college.shortName}</span>
                <h3>{college.officialName}</h3>
                <p>{college.city}, {college.state}</p>
              </div>
              <div className="admin-college-meta">
                <span><b>{college.courses.length}</b> {college.courses.length === 1 ? "course" : "courses"}</span>
                <span><b>{college.departments.length}</b> {college.departments.length === 1 ? "department" : "departments"}</span>
              </div>
              <div className="admin-college-actions">
                <button className="admin-secondary-button" type="button" onClick={() => onEdit(college)}>
                  <Pencil size={15} /> Edit
                </button>
                <button
                  className={`admin-status-button ${college.active ? "is-deactivate" : "is-activate"}`}
                  type="button"
                  disabled={changingCollegeId === college.id}
                  onClick={() => onToggleStatus(college)}
                >
                  {changingCollegeId === college.id
                    ? <LoaderCircle className="admin-spinner" size={15} />
                    : college.active ? <><X size={15} /> Deactivate</> : <><Check size={15} /> Activate</>}
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="admin-empty-state">
          <span><Building2 size={24} /></span>
          <h3>{totalCount ? "No colleges match this search" : "Your directory is ready"}</h3>
          <p>{totalCount ? "Try a different name, short name, city or state." : "Add an approved college to start building the central directory."}</p>
          {!totalCount && <button className="admin-primary-button" type="button" onClick={onAdd}><Plus size={16} /> Add the first college</button>}
        </div>
      )}
    </section>
  );
}

function CollegeEditor({ editor, setEditor, saving, error, onClose, onSave }) {
  const form = editor.form;
  const [relationError, setRelationError] = useState("");
  function updateField(field, value) {
    setRelationError("");
    setEditor((current) => ({ ...current, form: { ...current.form, [field]: value } }));
  }

  function updateCourse(key, field, value) {
    updateField("courses", form.courses.map((course) => (
      course.key === key ? { ...course, [field]: value } : course
    )));
  }

  function updateDepartment(key, field, value) {
    updateField("departments", form.departments.map((department) => (
      department.key === key ? { ...department, [field]: value } : department
    )));
  }

  function removeCourse(course) {
    if (form.departments.some((department) => department.courseKey === course.key)) {
      setRelationError("Move or unassign this course’s departments before removing the course.");
      return;
    }
    updateField("courses", form.courses.filter((item) => item.key !== course.key));
  }

  return (
    <div className="admin-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose();
    }}>
      <section className="admin-editor-modal" role="dialog" aria-modal="true" aria-labelledby="admin-editor-title">
        <header className="admin-editor-header">
          <div>
            <span className="admin-eyebrow">{editor.id ? "EDIT DIRECTORY ENTRY" : "NEW DIRECTORY ENTRY"}</span>
            <h2 id="admin-editor-title">{editor.id ? "Edit college" : "Add a college"}</h2>
          </div>
          <button type="button" className="admin-icon-button" onClick={onClose} disabled={saving} aria-label="Close form"><X size={19} /></button>
        </header>

        <form className="admin-college-form" onSubmit={onSave}>
          {error && <div className="admin-alert is-error" role="alert"><CircleAlert size={17} />{error}</div>}
          {relationError && <div className="admin-alert is-error" role="alert"><CircleAlert size={17} />{relationError}</div>}
          <div className="admin-form-section">
            <div className="admin-form-section-heading"><Building2 size={17} /><div><b>College information</b><small>Official directory details</small></div></div>
            <div className="admin-form-grid">
              <label className="admin-field admin-field-wide"><span>Official college name <i>*</i></span>
                <input value={form.officialName} onChange={(event) => updateField("officialName", event.target.value)} maxLength={200} required placeholder="Example: North Valley University" />
              </label>
              <label className="admin-field"><span>Short name / abbreviation <i>*</i></span>
                <input value={form.shortName} onChange={(event) => updateField("shortName", event.target.value)} maxLength={30} required placeholder="NVU" />
              </label>
              <label className="admin-field"><span>Official website</span>
                <input type="url" value={form.officialWebsite} onChange={(event) => updateField("officialWebsite", event.target.value)} maxLength={500} placeholder="https://college.edu" />
              </label>
              <label className="admin-field"><span>City <i>*</i></span>
                <input value={form.city} onChange={(event) => updateField("city", event.target.value)} maxLength={100} required placeholder="City" />
              </label>
              <label className="admin-field"><span>State <i>*</i></span>
                <input value={form.state} onChange={(event) => updateField("state", event.target.value)} maxLength={100} required placeholder="State" />
              </label>
            </div>
            <label className="admin-toggle-row">
              <input type="checkbox" checked={form.active} onChange={(event) => updateField("active", event.target.checked)} />
              <span className="admin-toggle-visual" />
              <span><b>College is active</b><small>Active colleges appear in the registration directory.</small></span>
            </label>
          </div>

          <div className="admin-form-section">
            <div className="admin-form-section-heading">
              <GraduationCap size={18} />
              <div><b>Courses</b><small>Add supported courses and set their availability.</small></div>
              <button className="admin-add-row-button" type="button" onClick={() => updateField("courses", [
                ...form.courses,
                { key: createRowKey("course-new"), id: null, name: "", active: true },
              ])}><Plus size={15} /> Add course</button>
            </div>
            {form.courses.length ? (
              <div className="admin-relation-list">
                {form.courses.map((course) => (
                  <div className="admin-relation-row" key={course.key}>
                    <input
                      aria-label="Course name"
                      value={course.name}
                      maxLength={150}
                      onChange={(event) => updateCourse(course.key, "name", event.target.value)}
                      placeholder="Course name"
                    />
                    <label className="admin-inline-checkbox"><input type="checkbox" checked={course.active} onChange={(event) => updateCourse(course.key, "active", event.target.checked)} /><span>Active</span></label>
                    <button className="admin-remove-row" type="button" onClick={() => removeCourse(course)} aria-label={`Remove ${course.name || "course"}`}><X size={17} /></button>
                  </div>
                ))}
              </div>
            ) : <p className="admin-form-empty">No courses added.</p>}
          </div>

          <div className="admin-form-section">
            <div className="admin-form-section-heading">
              <UsersRound size={17} />
              <div><b>Departments</b><small>Departments may be linked to a course or left unassigned.</small></div>
              <button className="admin-add-row-button" type="button" onClick={() => updateField("departments", [
                ...form.departments,
                { key: createRowKey("department-new"), id: null, courseKey: "", name: "", active: true },
              ])}><Plus size={15} /> Add department</button>
            </div>
            {form.departments.length ? (
              <div className="admin-relation-list">
                {form.departments.map((department) => (
                  <div className="admin-relation-row admin-department-row" key={department.key}>
                    <input
                      aria-label="Department name"
                      value={department.name}
                      maxLength={150}
                      onChange={(event) => updateDepartment(department.key, "name", event.target.value)}
                      placeholder="Department name"
                    />
                    <select
                      aria-label="Department course"
                      value={department.courseKey}
                      onChange={(event) => updateDepartment(department.key, "courseKey", event.target.value)}
                    >
                      <option value="">Unassigned</option>
                      {form.courses.map((course) => <option value={course.key} key={course.key}>{course.name || "Unnamed course"}</option>)}
                    </select>
                    <label className="admin-inline-checkbox"><input type="checkbox" checked={department.active} onChange={(event) => updateDepartment(department.key, "active", event.target.checked)} /><span>Active</span></label>
                    <button className="admin-remove-row" type="button" onClick={() => updateField("departments", form.departments.filter((item) => item.key !== department.key))} aria-label={`Remove ${department.name || "department"}`}><X size={17} /></button>
                  </div>
                ))}
              </div>
            ) : <p className="admin-form-empty">No departments added.</p>}
          </div>

          <footer className="admin-editor-footer">
            <button className="admin-secondary-button" type="button" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="admin-primary-button" type="submit" disabled={saving}>
              {saving ? <><LoaderCircle className="admin-spinner" size={16} /> Saving</> : <><Check size={16} /> Save college</>}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}

function AdminProfileSection({ admin }) {
  const createdAt = admin.createdAt ? new Date(admin.createdAt) : null;
  return (
    <section className="admin-profile-section">
      <div className="admin-section-intro">
        <div><span className="admin-eyebrow">ACCOUNT</span><h2>Admin profile</h2><p>Central Admin account details returned by the authentication service.</p></div>
      </div>
      <article className="admin-profile-card">
        <div className="admin-profile-banner"><span className="admin-profile-avatar"><ShieldCheck size={27} /></span><span className="admin-status is-active"><span />{admin.active ? "Active account" : "Inactive account"}</span></div>
        <div className="admin-profile-details">
          <div><small>Display name</small><b>{admin.displayName || "—"}</b></div>
          <div><small>Admin username</small><b>{admin.username || "—"}</b></div>
          <div><small>Email address</small><b>{admin.email || "—"}</b></div>
          <div><small>Account created</small><b>{createdAt ? createdAt.toLocaleDateString() : "—"}</b></div>
        </div>
        <p className="admin-profile-note"><LockKeyhole size={15} /> Profile editing is not available through the current admin API.</p>
      </article>
    </section>
  );
}

function UnavailableSection({ icon: Icon, title, description }) {
  return (
    <section className="admin-unavailable-section">
      <span className="admin-unavailable-icon"><Icon size={25} /></span>
      <span className="admin-eyebrow">BACKEND SUPPORT NOT AVAILABLE</span>
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="admin-future-label">Prepared for a future phase</div>
    </section>
  );
}

function LoadingLine({ label }) {
  return <div className="admin-loading-line"><LoaderCircle className="admin-spinner" size={18} /><span>{label}</span></div>;
}
