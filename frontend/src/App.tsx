import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ShapeGrid from './components/shared/ShapeGrid'
import { ToastProvider } from './components/ui/ToastProvider'
import { DemoProvider } from './hooks/DemoContext'
import { PortalLayout } from './layouts/PortalLayout'
import { ClassAnalyticsPage } from './pages/faculty/ClassAnalyticsPage'
import { FacultyOverviewPage } from './pages/faculty/FacultyOverviewPage'
import { RecoveryTrackingPage } from './pages/faculty/RecoveryTrackingPage'
import { RootCauseIntelligencePage } from './pages/faculty/RootCauseIntelligencePage'
import { StudentMonitoringPage } from './pages/faculty/StudentMonitoringPage'
import { UploadResultsPage } from './pages/faculty/UploadResultsPage'
import { LandingPage } from './pages/landing/LandingPage'
import { DiagnosticMathPage } from './pages/shared/DiagnosticMathPage'
import { DiagnosticQuizPage } from './pages/student/DiagnosticQuizPage'
import { RecoveryPlanPage } from './pages/student/RecoveryPlanPage'
import { RecoveryTestPage } from './pages/student/RecoveryTestPage'
import { StudentDiagnosticsPage } from './pages/student/StudentDiagnosticsPage'
import { StudentOverviewPage } from './pages/student/StudentOverviewPage'
import { StudentProgressPage } from './pages/student/StudentProgressPage'

export default function App() {
  return (
    <ToastProvider>
      <DemoProvider>
        <div className="relative min-h-screen bg-[#04141E] text-[#F2FCFD]">
          <div className="pointer-events-none fixed inset-0 z-0">
            <ShapeGrid
              shape="hexagon"
              cellSize={54}
              lineWidth={1.15}
              direction="diagonal"
              speed={0.22}
              backgroundColor="#04141E"
              lineColor="rgba(100, 219, 232, 0.22)"
              hoverColor="#64DBE8"
              hoverFillColor="rgba(100, 219, 232, 0.16)"
              fade={0.22}
            />
          </div>
          <div className="relative z-10">
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />

                <Route path="/student" element={<PortalLayout portalRole="student" />}>
                  <Route index element={<Navigate to="overview" replace />} />
                  <Route path="overview" element={<StudentOverviewPage />} />
                  <Route path="diagnostics" element={<StudentDiagnosticsPage />} />
                  <Route path="quiz" element={<DiagnosticQuizPage />} />
                  <Route path="recovery-plan" element={<RecoveryPlanPage />} />
                  <Route path="recovery-test" element={<RecoveryTestPage />} />
                  <Route path="progress" element={<StudentProgressPage />} />
                  <Route path="engine-logic" element={<DiagnosticMathPage />} />
                </Route>

                <Route path="/faculty" element={<PortalLayout portalRole="faculty" />}>
                  <Route index element={<Navigate to="overview" replace />} />
                  <Route path="overview" element={<FacultyOverviewPage />} />
                  <Route path="upload" element={<UploadResultsPage />} />
                  <Route path="analytics" element={<ClassAnalyticsPage />} />
                  <Route path="root-cause" element={<RootCauseIntelligencePage />} />
                  <Route path="monitoring" element={<StudentMonitoringPage />} />
                  <Route path="recovery" element={<RecoveryTrackingPage />} />
                  <Route path="engine-logic" element={<DiagnosticMathPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </div>
        </div>
      </DemoProvider>
    </ToastProvider>
  )
}
