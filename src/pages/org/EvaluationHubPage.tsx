import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { GenVerseShell } from '@/components/layout/GenVerseShell';
import { PageHeader } from '@/components/layout/AppShell';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ClipboardCheck, Database, List, FileText, BarChart3, FileUp, History, Target } from 'lucide-react';
import { PassMarksSettings } from '@/components/evaluation/PassMarksSettings';
import { EvalPaperImportPanel } from '@/components/evaluation/EvalPaperImportPanel';
import { useWorkspaceContext } from '@/contexts/WorkspaceContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { EvalPaperConfigPanel } from '@/components/evaluation/EvalPaperConfigPanel';
import { EvalQuestionBank } from '@/components/evaluation/EvalQuestionBank';
import { BankUnitReportButton } from '@/components/evaluation/BankUnitReportButton';
import { EvalPapersList } from '@/components/evaluation/EvalPapersList';
import { useStartEvalGeneration } from '@/hooks/use-evaluation';
import { useQueryClient } from '@tanstack/react-query';
import type { EvalPaperConfig } from '@/hooks/use-evaluation';
import { EvalAssessmentConfigPanel } from '@/components/evaluation/EvalAssessmentConfigPanel';
import { EvalStudentDistributor } from '@/components/evaluation/EvalStudentDistributor';
import { EvalAssessmentsList } from '@/components/evaluation/EvalAssessmentsList';
import { EvalAssessmentReport } from '@/components/evaluation/EvalAssessmentReport';
import { EvalReportsList } from '@/components/evaluation/EvalReportsList';
import { HubUserHistory } from '@/components/evaluation/HubUserHistory';
import type { NewAssessmentSeed } from '@/lib/assessment-hierarchy';

const DEFAULT_CONFIG: EvalPaperConfig = {
  title: '',
  difficulty: 'medium',
  mode: 'exam',
  negativeMarking: false,
  questionCount: 20,
  questionTypes: ['mcq'],
  mcqSubtypes: ['standard'],
  typeWeightage: { mcq: 100 },
  subjects: [
    {
      id: crypto.randomUUID(),
      subject: '',
      weightage: 100,
      sourceType: 'online',
      chapters: [],
    },
  ],
};

type AssessmentView = 'list' | 'create' | 'distribute';

export function EvaluationHubPage() {
  const navigate = useNavigate();
  const { hasEvaluation } = useWorkspaceContext();
  const qc = useQueryClient();
  const { canAccessFeature } = useSubscription();
  const [config, setConfig] = useState<EvalPaperConfig>(DEFAULT_CONFIG);

  // Assessment tab state
  const [assessmentView, setAssessmentView] = useState<AssessmentView>('list');
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(null);
  /** Where in the assessments tree "New" was pressed — the form starts already placed there. */
  const [createSeed, setCreateSeed] = useState<NewAssessmentSeed | null>(null);

  // Reports tab state
  const [reportAssessmentId, setReportAssessmentId] = useState<string | null>(null);
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() => {
    return (location.state as any)?.tab || 'create';
  });

  // Restore tab when navigating back with state
  useEffect(() => {
    const tab = (location.state as any)?.tab;
    if (tab) setActiveTab(tab);
  }, [location.state]);

  const startGeneration = useStartEvalGeneration();

  useEffect(() => {
    if (!hasEvaluation) {
      navigate('/org', { replace: true });
    }
  }, [hasEvaluation, navigate]);

  if (!hasEvaluation) return null;

  const handleGenerate = async () => {
    try {
      const jobId = await startGeneration.mutateAsync(config);
      navigate(`/org/evaluation/generating/${jobId}`, { state: { config } });
    } catch {
      // Error handled by mutation's onError
    }
  };

  // Assessment tab handlers
  const handleAssessmentCreated = (assessmentId: string) => {
    setActiveAssessmentId(assessmentId);
    setAssessmentView('distribute');
  };

  const handleDistributeDone = () => {
    setAssessmentView('list');
    setActiveAssessmentId(null);
  };

  const handleDistribute = (assessmentId: string) => {
    setActiveAssessmentId(assessmentId);
    setAssessmentView('distribute');
  };

  // An attempt to open on: from the History tab, a row opens that attempt's own report, not just the assessment's.
  const [reportAttempt, setReportAttempt] = useState<{ attemptId: string; label: string } | null>(null);
  /** Which tab a report was opened from, so Back returns to it. */
  const [reportOrigin, setReportOrigin] = useState<'reports' | 'history'>('reports');
  const handleViewReport = (assessmentId: string, attempt?: { attemptId: string; label: string }, from: 'reports' | 'history' = 'reports') => {
    setReportAssessmentId(assessmentId);
    setReportAttempt(attempt ?? null);
    setReportOrigin(from);
    setActiveTab('reports');
  };

  return (
    <GenVerseShell>
      <PageHeader
        title="Evaluation Hub"
        description="Generate question sets, manage the bank, and run assessments."
        breadcrumbs={[{ label: 'Admin', href: '/org/dashboard' }, { label: 'Evaluation Hub' }]}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="-mx-4 px-4 lg:mx-0 lg:px-0 overflow-x-auto scrollbar-thin">
            <TabsList className="flex w-max lg:w-auto">
              <TabsTrigger value="create" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <ClipboardCheck className="h-4 w-4" />
                Generate Question Set
              </TabsTrigger>
              <TabsTrigger value="import" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <FileUp className="h-4 w-4" />
                Import Paper
              </TabsTrigger>
              <TabsTrigger value="bank" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <Database className="h-4 w-4" />
                Question Bank
              </TabsTrigger>
              <TabsTrigger value="papers" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <List className="h-4 w-4" />
                Collections
              </TabsTrigger>
              <TabsTrigger value="assessments" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <FileText className="h-4 w-4" />
                Assessments
              </TabsTrigger>
              <TabsTrigger value="reports" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <BarChart3 className="h-4 w-4" />
                Reports
              </TabsTrigger>
              <TabsTrigger value="history" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <History className="h-4 w-4" />
                History
              </TabsTrigger>
              <TabsTrigger value="passmarks" className="gap-1.5 flex-shrink-0 whitespace-nowrap">
                <Target className="h-4 w-4" />
                Pass marks
              </TabsTrigger>
            </TabsList>
          </div>

          {canAccessFeature('evaluation_hub', 'paper_creation') && (
            <TabsContent value="create">
              <EvalPaperConfigPanel
                config={config}
                onChange={setConfig}
                onGenerate={handleGenerate}
                isGenerating={startGeneration.isPending}
                generatingMessage={startGeneration.isPending ? 'Queuing job…' : ''}
              />
            </TabsContent>
          )}

          {canAccessFeature('evaluation_hub', 'paper_creation') && (
            <TabsContent value="import">
              <EvalPaperImportPanel
                onImported={() => {
                  qc.invalidateQueries({ queryKey: ['eval-papers'] });
                  setActiveTab('papers');
                }}
              />
            </TabsContent>
          )}

          {canAccessFeature('evaluation_hub', 'question_bank') && (
            <TabsContent value="bank">
              <div className="mb-3 flex justify-end">
                <BankUnitReportButton />
              </div>
              <EvalQuestionBank />
            </TabsContent>
          )}

          <TabsContent value="papers">
            <EvalPapersList />
          </TabsContent>

          <TabsContent value="assessments">
            {assessmentView === 'create' ? (
              <EvalAssessmentConfigPanel
                // A new key per seed, so starting from a different spot in the tree starts the form afresh.
                key={JSON.stringify(createSeed ?? null)}
                initialTag={createSeed ?? undefined}
                onCreated={handleAssessmentCreated}
                onBack={() => setAssessmentView('list')}
              />
            ) : assessmentView === 'distribute' && activeAssessmentId ? (
              <EvalStudentDistributor
                assessmentId={activeAssessmentId}
                onDone={handleDistributeDone}
                onBack={() => setAssessmentView('list')}
              />
            ) : (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                    onClick={() => {
                      setCreateSeed(null);
                      setAssessmentView('create');
                    }}
                  >
                    <FileText className="h-4 w-4" />
                    Create Assessment
                  </button>
                </div>
                <EvalAssessmentsList
                  onDistribute={handleDistribute}
                  onCreate={seed => {
                    setCreateSeed(seed);
                    setAssessmentView('create');
                  }}
                />
              </div>
            )}
          </TabsContent>

          <TabsContent value="passmarks">
            <PassMarksSettings />
          </TabsContent>

          {/* By user: who attended what, from the server's history. Opening an assessment's report from here lands on the Reports tab. */}
          {canAccessFeature('evaluation_hub', 'reports') && (
            <TabsContent value="history">
              <HubUserHistory onViewReport={(id, attempt) => handleViewReport(id, attempt, 'history')} />
            </TabsContent>
          )}
          {canAccessFeature('evaluation_hub', 'reports') && (
            <TabsContent value="reports">
              {reportAssessmentId ? (
                <EvalAssessmentReport
                  // A new key per assessment and attempt, so opening another starts it afresh.
                  key={`:`}
                  assessmentId={reportAssessmentId}
                  initialAttempt={reportAttempt}
                  onBack={() => {
                    setReportAssessmentId(null);
                    setReportAttempt(null);
                    // Back from a report opened in History goes to History, not to the list of reports.
                    if (reportOrigin === 'history') setActiveTab('history');
                  }}
                />
              ) : (
                <EvalReportsList onViewReport={handleViewReport} />
              )}
            </TabsContent>
          )}
        </Tabs>
    </GenVerseShell>
  );
}
