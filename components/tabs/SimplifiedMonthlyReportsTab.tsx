import { useSupabaseSetting } from '../../lib/useSupabaseSetting';
import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CalendarRange,
  Check,
  Download,
  Edit2,
  Eye,
  FileText,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  X
} from 'lucide-react';
import {
  ClientDailyReport,
  MonthlyReport,
  MonthlyReportQuestion,
  MonthlyReportQuestionAnswer,
  MonthlyReportSectionId,
  QuarterlyReport,
  UserRole
} from '../../types';
import { QuarterlyReportsSubTab } from './QuarterlyReportsSubTab';
import { ReportFilterBar, DateFilterPreset, getDateRangeFromPreset } from '../ReportFilterBar';


interface MonthlyReportsTabProps {
  reports?: MonthlyReport[];
  quarterlyReports?: QuarterlyReport[];
  clientDailyReports?: ClientDailyReport[];
  clientId: string;
  brandName?: string;
  userRole?: UserRole;
  onAddReport?: (rep: Omit<MonthlyReport, 'id'>) => void;
  onUpdateReport?: (id: string, fields: Partial<MonthlyReport>) => void;
  onDeleteReport?: (id: string) => void;
  onAddQuarterlyReport?: (rep: Omit<QuarterlyReport, 'id' | 'createdAt'>) => void;
  onUpdateQuarterlyReport?: (id: string, fields: Partial<QuarterlyReport>) => void;
  onDeleteQuarterlyReport?: (id: string) => void;
}

type MonthlySectionMeta = {
  id: MonthlyReportSectionId;
  title: string;
  subtitle: string;
};

export const MONTHLY_SECTIONS: MonthlySectionMeta[] = [
  {
    id: 'business',
    title: '1. MONTHLY BUSINESS PERFORMANCE',
    subtitle: 'أرقام الشهر الأساسية + تقييم بسيط لأداء البيزنس'
  },
  {
    id: 'marketing',
    title: '2. MARKETING PERFORMANCE',
    subtitle: 'ملخص الإعلانات والمحتوى وأفضل ما حقق نتيجة'
  },
  {
    id: 'health',
    title: '3. KEY MONTHLY INSIGHTS',
    subtitle: 'المنتجات والعملاء والتشغيل وما نجح وما يحتاج تحسين'
  },
  {
    id: 'next_month',
    title: '4. NEXT MONTH ACTIONS',
    subtitle: 'الخلاصة والهدف والأولويات والتغييرات للشهر القادم'
  }
];

export const DEFAULT_MONTHLY_REPORT_QUESTIONS: MonthlyReportQuestion[] = [
  {
    "id": "m_business_summary",
    "sectionId": "business",
    "label": "Business Performance Summary",
    "placeholder": "تقييم الأداء في سطرين: كويس، متوسط أو ضعيف؟ وإيه أهم سبب؟",
    "standardKey": "businessPerformanceSummary",
    "type": "textarea"
  },
  {
    "id": "m_marketing_ads",
    "sectionId": "marketing",
    "label": "Ads Performance Summary",
    "placeholder": "الصرف، الشراء حسب Meta، CPP، وأفضل كامبين أو كريتيف لو يستحق الذكر.",
    "standardKey": "adsPerformanceSummary",
    "type": "textarea"
  },
  {
    "id": "m_marketing_organic",
    "sectionId": "marketing",
    "label": "Content Performance",
    "placeholder": "اتجاه الفيوز والفولورز وأهم فرق بين المنصات، للمحتوى ككل.",
    "standardKey": "organicPerformanceSummary",
    "type": "textarea"
  },
  {
    "id": "m_health_key",
    "sectionId": "health",
    "label": "Key Insights",
    "placeholder": "أهم ما أثر على المبيعات أو غير القرار: المنتج، العملاء، التشغيل، وما نجح أو يحتاج تحسين.",
    "standardKey": "keyInsight",
    "type": "textarea"
  },
  {
    "id": "m_next_actions",
    "sectionId": "next_month",
    "label": "Next Month Goal & Actions",
    "placeholder": "الهدف وأهم 2–3 خطوات، بما فيها التيستات المهمة.",
    "standardKey": "mainGoal",
    "type": "textarea"
  },
  {
    "id": "m_next_client",
    "sectionId": "next_month",
    "label": "Action Required from Client",
    "placeholder": "المطلوب من العميل (اختياري).",
    "standardKey": "clientActionRequired",
    "type": "textarea"
  }
];

const hasValue = (value: unknown) => {
  if (typeof value === 'number') return Number.isFinite(value);
  return String(value ?? '').trim().length > 0;
};

const getDailyOrders = (report: ClientDailyReport): number | undefined => {
  if (typeof report.totalOrders === 'number' && Number.isFinite(report.totalOrders)) return report.totalOrders;
  if (typeof report.ordersCount === 'number' && Number.isFinite(report.ordersCount)) return report.ordersCount;
  const raw = String(report.ordersCount ?? '').trim();
  return /^\d+$/.test(raw) ? Number(raw) : undefined;
};

const getMonthlyPeriod = (month: string, startDate?: string, endDate?: string) => {
  const start = startDate || (month ? month + '-01' : '');
  let end = endDate || '';
  if (!end && month) {
    const [year, monthNumber] = month.split('-').map(Number);
    const lastDay = new Date(year, monthNumber, 0).getDate();
    end = month + '-' + String(lastDay).padStart(2, '0');
  }
  return { start, end };
};

const reportPeriodLabel = (report: MonthlyReport) => { const p = getMonthlyPeriod(report.month, report.startDate, report.endDate); return [p.start, p.end].filter(Boolean).join(' → '); };

const calculateBusinessSnapshot = (selectedDailyReports: ClientDailyReport[]) => {
    const totalOrders = selectedDailyReports.reduce((sum, report) => sum + (getDailyOrders(report) ?? 0), 0);
    const totalItems = selectedDailyReports.reduce(
      (sum, report) => sum + (typeof report.totalItems === 'number' ? report.totalItems : 0),
      0
    );
    const totalRevenue = selectedDailyReports.reduce(
      (sum, report) => sum + (Number(report.salesAmount) || 0),
      0
    );
    const cancelledOrders = selectedDailyReports.reduce(
      (sum, report) => sum + (Number(report.cancelledOrdersCount) || 0),
      0
    );
    const returnsCount = selectedDailyReports.reduce(
      (sum, report) => sum + (typeof report.returnsCount === 'number' && Number.isFinite(report.returnsCount) ? report.returnsCount : 0),
      0
    );
    const platformTotals: Record<string, number> = {};
    selectedDailyReports.forEach(report => {
      (report.platformOrders || []).forEach(item => {
        const platform = item.platform.trim();
        if (!platform || !(Number(item.orders) > 0)) return;
        platformTotals[platform] = (platformTotals[platform] || 0) + (Number(item.orders) || 0);
      });
    });
    const topPlatformEntry = Object.entries(platformTotals).sort((a, b) => b[1] - a[1])[0];
    return {
      totalOrders: selectedDailyReports.every(r => getDailyOrders(r) !== undefined) && selectedDailyReports.length ? totalOrders : undefined,
      totalItems: selectedDailyReports.length && selectedDailyReports.every(r => typeof r.totalItems === 'number') ? totalItems : undefined,
      totalRevenue: selectedDailyReports.length ? totalRevenue : undefined,
      aov: totalOrders > 0 && selectedDailyReports.every(r => getDailyOrders(r) !== undefined) ? totalRevenue / totalOrders : undefined,
      cancelledOrders: selectedDailyReports.length && selectedDailyReports.every(r => typeof r.cancelledOrdersCount === 'number') ? cancelledOrders : undefined,
      returnsCount: selectedDailyReports.some(r => typeof r.returnsCount === 'number' && Number.isFinite(r.returnsCount)) ? returnsCount : undefined,
      topSalesPlatform: topPlatformEntry ? topPlatformEntry[0] : '',
      reportCount: selectedDailyReports.length
    };
};


export const SimplifiedMonthlyReportsTab: React.FC<MonthlyReportsTabProps> = ({
  reports = [],
  quarterlyReports = [],
  clientDailyReports = [],
  clientId,
  brandName,
  userRole,
  onAddReport,
  onUpdateReport,
  onDeleteReport,
  onAddQuarterlyReport,
  onUpdateQuarterlyReport,
  onDeleteQuarterlyReport
}) => {
  const isClient = userRole === 'client';
  const [activeSubPage, setActiveSubPage] = useState<'monthly' | 'quarterly'>('monthly');
  

  const clientReports = reports
    .filter(report => report.clientId === clientId)
    .sort((a, b) => (b.endDate || b.month || '').localeCompare(a.endDate || a.month || ''));

  const [questions, setQuestions] = useSupabaseSetting<MonthlyReportQuestion[]>(
    'monthly_report_questions_simple_v3',
    null,
    DEFAULT_MONTHLY_REPORT_QUESTIONS,
    !isClient
  );

  const [showForm, setShowForm] = useState(false);
  const [editingReport, setEditingReport] = useState<MonthlyReport | null>(null);
  const [viewingReport, setViewingReport] = useState<MonthlyReport | null>(null);
  const [deletingReportId, setDeletingReportId] = useState<string | null>(null);
  const [deletingQuestion, setDeletingQuestion] = useState<MonthlyReportQuestion | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const [reportTitle, setReportTitle] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formQuestions, setFormQuestions] = useState<MonthlyReportQuestion[]>(questions);
  const [formValues, setFormValues] = useState<Record<string, string | number>>({});

  const [addingToSection, setAddingToSection] = useState<MonthlyReportSectionId | null>(null);
  const [newQuestionLabel, setNewQuestionLabel] = useState('');
  const [newQuestionType, setNewQuestionType] = useState<'number' | 'text' | 'textarea'>('textarea');
  const [newQuestionPlaceholder, setNewQuestionPlaceholder] = useState('');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [editingQuestionLabel, setEditingQuestionLabel] = useState('');
  const [editingQuestionPlaceholder, setEditingQuestionPlaceholder] = useState('');
  const [editingQuestionType, setEditingQuestionType] = useState<'number' | 'text' | 'textarea'>('textarea');

  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  const selectedDailyReports = useMemo(() => {
    if (!startDate || !endDate || startDate > endDate) return [];
    const period = { start: startDate, end: endDate };
    return clientDailyReports.filter(report => {
      if (report.clientId !== clientId) return false;
      if (period.start && report.date < period.start) return false;
      if (period.end && report.date > period.end) return false;
      return true;
    });
  }, [clientDailyReports, clientId, startDate, endDate]);

  const businessSnapshot = useMemo(() => calculateBusinessSnapshot(selectedDailyReports), [selectedDailyReports]);

  // Recalculate saved report KPIs from the current daily records, never from a stale saved snapshot.
  const withLiveMetrics = (report: MonthlyReport): MonthlyReport => {
    const period = getMonthlyPeriod(report.month, report.startDate, report.endDate);
    if (!period.start || !period.end || period.start > period.end) return report;
    const snapshot = calculateBusinessSnapshot(clientDailyReports.filter(daily =>
      daily.clientId === report.clientId && daily.date >= period.start && daily.date <= period.end
    ));
    return {
      ...report,
      totalOrders: snapshot.totalOrders,
      totalItems: snapshot.totalItems,
      totalRevenue: snapshot.totalRevenue,
      aov: snapshot.aov?.toFixed(2),
      cancelledOrders: snapshot.cancelledOrders,
      returnsCount: snapshot.returnsCount,
      topSalesPlatform: snapshot.topSalesPlatform || undefined
    };
  };
  const liveViewingReport = viewingReport ? withLiveMetrics(viewingReport) : null;

  const initializeValues = (sourceQuestions: MonthlyReportQuestion[]) => {
    const values: Record<string, string | number> = {};
    sourceQuestions.forEach(question => {
      values[question.id] = '';
      if (question.standardKey) values[question.standardKey] = '';
    });
    return values;
  };

  const handleOpenCreate = () => {
    const sourceQuestions = questions.length ? questions : DEFAULT_MONTHLY_REPORT_QUESTIONS;
    setEditingReport(null);
    setReportTitle('');
    setStartDate('');
    setEndDate('');
    setFormQuestions(sourceQuestions);
    setFormValues(initializeValues(sourceQuestions));
    setAddingToSection(null);
    setEditingQuestionId(null);
    setShowForm(true);
  };

  const handleOpenEdit = (report: MonthlyReport) => {
    const sourceQuestions = report.customSectionsQuestions?.length
      ? report.customSectionsQuestions
      : (questions.length ? questions : DEFAULT_MONTHLY_REPORT_QUESTIONS);
    const values = initializeValues(sourceQuestions);

    (report.questionsList || []).forEach(answer => {
      values[answer.id] = answer.answer;
      if (answer.standardKey) values[answer.standardKey] = answer.answer;
    });

    sourceQuestions.forEach(question => {
      if (!question.standardKey || values[question.standardKey] !== '') return;
      const legacyValue = (report as any)[question.standardKey];
      if (legacyValue !== undefined && legacyValue !== null) {
        values[question.standardKey] = legacyValue;
        values[question.id] = legacyValue;
      }
    });

    setEditingReport(report);
    setReportTitle(report.title || '');
    const period = getMonthlyPeriod(report.month, report.startDate, report.endDate);
    setStartDate(period.start);
    setEndDate(period.end);
    setFormQuestions(sourceQuestions);
    setFormValues(values);
    setAddingToSection(null);
    setEditingQuestionId(null);
    setShowForm(true);
  };

  const handleValueChange = (question: MonthlyReportQuestion, value: string | number) => {
    setFormValues(current => {
      const next = { ...current, [question.id]: value };
      if (question.standardKey) next[question.standardKey] = value;
      return next;
    });
  };

  const getQuestionValue = (question: MonthlyReportQuestion) => {
    if (formValues[question.id] !== undefined) return formValues[question.id];
    if (question.standardKey && formValues[question.standardKey] !== undefined) {
      return formValues[question.standardKey];
    }
    return '';
  };

  const syncTemplateIfCreating = (nextQuestions: MonthlyReportQuestion[]) => {
    if (!editingReport) setQuestions(nextQuestions);
  };

  const handleAddQuestion = (sectionId: MonthlyReportSectionId) => {
    setAddingToSection(sectionId);
    setNewQuestionLabel('');
    setNewQuestionPlaceholder('');
    setNewQuestionType('textarea');
  };

  const handleSaveNewQuestion = () => {
    if (!addingToSection || !newQuestionLabel.trim()) return;
    const newQuestion: MonthlyReportQuestion = {
      id: 'custom_m_q_' + Date.now(),
      sectionId: addingToSection,
      label: newQuestionLabel.trim(),
      placeholder: newQuestionPlaceholder.trim() || undefined,
      type: newQuestionType
    };
    const next = [...formQuestions, newQuestion];
    setFormQuestions(next);
    syncTemplateIfCreating(next);
    setFormValues(current => ({ ...current, [newQuestion.id]: '' }));
    setAddingToSection(null);
  };

  const handleStartEditQuestion = (question: MonthlyReportQuestion) => {
    setEditingQuestionId(question.id);
    setEditingQuestionLabel(question.label);
    setEditingQuestionPlaceholder(question.placeholder || '');
    setEditingQuestionType(question.type);
  };

  const handleSaveEditQuestion = (questionId: string) => {
    if (!editingQuestionLabel.trim()) return;
    const next = formQuestions.map(question =>
      question.id === questionId
        ? {
            ...question,
            label: editingQuestionLabel.trim(),
            placeholder: editingQuestionPlaceholder.trim() || undefined,
            type: editingQuestionType
          }
        : question
    );
    setFormQuestions(next);
    syncTemplateIfCreating(next);
    setEditingQuestionId(null);
  };

  const confirmDeleteQuestion = () => {
    if (!deletingQuestion) return;
    const next = formQuestions.filter(question => question.id !== deletingQuestion.id);
    setFormQuestions(next);
    syncTemplateIfCreating(next);
    setDeletingQuestion(null);
  };

  const handleResetSection = (sectionId: MonthlyReportSectionId) => {
    const defaults = DEFAULT_MONTHLY_REPORT_QUESTIONS.filter(question => question.sectionId === sectionId);
    const next = [
      ...formQuestions.filter(question => question.sectionId !== sectionId),
      ...defaults
    ].sort((a, b) => {
      const aSection = MONTHLY_SECTIONS.findIndex(section => section.id === a.sectionId);
      const bSection = MONTHLY_SECTIONS.findIndex(section => section.id === b.sectionId);
      return aSection - bSection;
    });
    setFormQuestions(next);
    syncTemplateIfCreating(next);
  };

  const getTextValue = (key: string) => String(formValues[key] ?? '').trim();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isClient || !startDate || !endDate || startDate > endDate) return;

    const questionsList: MonthlyReportQuestionAnswer[] = formQuestions.map(question => {
      const raw = getQuestionValue(question);
      return {
        id: question.id,
        sectionId: question.sectionId,
        question: question.label,
        answer: question.type === 'number' ? Number(raw) || 0 : String(raw).trim(),
        type: question.type,
        standardKey: question.standardKey
      };
    });

    const payload: Omit<MonthlyReport, 'id'> = {
      clientId,
      title: reportTitle.trim() || undefined,
      month: startDate.slice(0, 7), // compatibility with existing storage
      startDate,
      endDate,
      totalOrders: businessSnapshot.totalOrders,
      totalItems: businessSnapshot.totalItems,
      totalRevenue: businessSnapshot.totalRevenue,
      cancelledOrders: businessSnapshot.cancelledOrders,
      returnsCount: businessSnapshot.returnsCount,
      topSalesPlatform: businessSnapshot.topSalesPlatform || undefined,
      aov: businessSnapshot.aov?.toFixed(2),

      keyInsight: getTextValue('keyInsight') || undefined,
      businessPerformanceSummary: getTextValue('businessPerformanceSummary') || undefined,
      adsPerformanceSummary: getTextValue('adsPerformanceSummary') || undefined,
      organicPerformanceSummary: getTextValue('organicPerformanceSummary') || undefined,
      bestCampaignCreative: getTextValue('bestCampaignCreative') || undefined,
      productInsight: getTextValue('productInsight') || undefined,
      customerSalesInsights: getTextValue('customerSalesInsights') || undefined,
      keySalesInsights: getTextValue('customerSalesInsights') || undefined,
      operationalIssues: getTextValue('operationalIssues') || undefined,
      pricingShippingStockIssues: getTextValue('operationalIssues') || undefined,
      whatWorked: getTextValue('whatWorked') || undefined,
      whatNeedsImprovement: getTextValue('whatNeedsImprovement') || undefined,
      whatDidntWork: getTextValue('whatNeedsImprovement') || undefined,
      monthlyGrowthSummary: getTextValue('monthlyGrowthSummary') || undefined,
      mainGoal: getTextValue('mainGoal') || undefined,
      topPriorities: getTextValue('topPriorities') || undefined,
      nextMonthChanges: getTextValue('nextMonthChanges') || undefined,
      newTests: getTextValue('nextMonthChanges') || undefined,
      clientActionRequired: getTextValue('clientActionRequired') || undefined,

      customAnswers: formValues,
      questionsList,
      customSectionsQuestions: formQuestions
    };

    if (editingReport && onUpdateReport) {
      onUpdateReport(editingReport.id, payload);
    } else if (onAddReport) {
      onAddReport(payload);
    }
    setShowForm(false);
  };

  const handleExportPDF = async (report: MonthlyReport) => {
    try {
      setExportingId(report.id);
      const { exportMonthlyReportToPDF } = await import('../../utils/pdfExporter');
      await exportMonthlyReportToPDF(withLiveMetrics(report), brandName || 'البراند');
    } finally {
      setExportingId(null);
    }
  };

  const filteredMonthlyReports = clientReports.filter(report => {
    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      const searchable = [
        report.title,
        report.month,
        report.startDate,
        report.endDate,
        report.mainGoal,
        report.monthlyGrowthSummary,
        report.businessPerformanceSummary,
        ...(report.questionsList || []).flatMap(item => [item.question, String(item.answer ?? '')])
      ].filter(Boolean).join(' ').toLowerCase();
      if (!searchable.includes(query)) return false;
    }

    const { start: reportStart, end: reportEnd } = getMonthlyPeriod(report.month, report.startDate, report.endDate);
    if (startDateFilter && reportEnd && reportEnd < startDateFilter) return false;
    if (endDateFilter && reportStart && reportStart > endDateFilter) return false;
    return true;
  });

  const reportQuestionsForView = (report: MonthlyReport, sectionId: MonthlyReportSectionId) => {
    const answers = report.questionsList || [];
    return answers.filter(answer => answer.sectionId === sectionId && hasValue(answer.answer));
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#F9F8F6] border border-[#E5E5E0] rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <span className="px-2.5 py-0.5 bg-[#5A5A40]/10 text-[#5A5A40] border border-[#5A5A40]/20 rounded-full text-[10px] font-extrabold">
            Monthly & Quarterly Reports
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-[#2D2D2A] flex items-center gap-2 mt-2">
            <CalendarRange className="w-5 h-5 text-[#5A5A40]" />
            <span>Monthly & Quarterly Reports</span>
          </h2>
          <p className="text-xs text-[#8E8E85] mt-1">
            تقارير مختصرة وواضحة لمتابعة أداء البراند والقرارات القادمة.
          </p>
        </div>

        {activeSubPage === 'monthly' && !isClient && (
          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2.5 bg-[#5A5A40] hover:bg-[#4a4a34] text-white font-extrabold rounded-2xl text-xs transition flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            إضافة تقرير شهري جديد
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 bg-[#F9F8F6] p-1.5 rounded-2xl border border-[#E5E5E0] w-full sm:w-fit shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveSubPage('monthly')}
          className={'flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ' +
            (activeSubPage === 'monthly' ? 'bg-[#5A5A40] text-white' : 'text-[#8E8E85] hover:bg-white')}
        >
          <Calendar className="w-4 h-4" />
          التقارير الشهرية
        </button>
        <button
          type="button"
          onClick={() => setActiveSubPage('quarterly')}
          className={'flex-1 sm:flex-none px-4 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer ' +
            (activeSubPage === 'quarterly' ? 'bg-[#5A5A40] text-white' : 'text-[#8E8E85] hover:bg-white')}
        >
          <Layers className="w-4 h-4" />
          التقارير الربع سنوية
        </button>
      </div>

      {activeSubPage === 'monthly' && (
        <div className="space-y-4">
          <ReportFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            datePreset={datePreset}
            onDatePresetChange={preset => {
              setDatePreset(preset);
              const range = getDateRangeFromPreset(preset);
              setStartDateFilter(range.startDate);
              setEndDateFilter(range.endDate);
            }}
            startDate={startDateFilter}
            onStartDateChange={value => {
              setStartDateFilter(value);
              setDatePreset('custom');
            }}
            endDate={endDateFilter}
            onEndDateChange={value => {
              setEndDateFilter(value);
              setDatePreset('custom');
            }}
            onReset={() => {
              setSearchQuery('');
              setDatePreset('all');
              setStartDateFilter('');
              setEndDateFilter('');
            }}
            placeholder="ابحث باسم التقرير، الشهر، الملخص أو الهدف..."
            totalCount={clientReports.length}
            filteredCount={filteredMonthlyReports.length}
          />

          {filteredMonthlyReports.length === 0 ? (
            <div className="bg-white border-2 border-dashed border-[#E5E5E0] rounded-3xl p-10 sm:p-14 text-center space-y-3">
              <div className="w-14 h-14 bg-[#F9F8F6] border border-[#E5E5E0] rounded-2xl flex items-center justify-center mx-auto text-[#5A5A40]">
                <BarChart3 className="w-7 h-7" />
              </div>
              <h4 className="text-base font-extrabold text-[#2D2D2A]">
                {clientReports.length === 0 ? 'لا توجد تقارير شهرية مسجلة بعد' : 'لا توجد نتائج مطابقة للفلتر'}
              </h4>
              <p className="text-xs text-[#8E8E85] max-w-md mx-auto">
                التقرير الشهري الجديد مكوّن من 4 أقسام فقط، وأرقام البيزنس الأساسية تُسحب من Client Daily Reports.
              </p>
              {!isClient && clientReports.length === 0 && (
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="px-4 py-2 bg-[#5A5A40] text-white rounded-xl text-xs font-extrabold cursor-pointer"
                >
                  إضافة أول تقرير شهري
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {filteredMonthlyReports.map(report => {
            return (
              <div key={report.id} className="bg-white border border-[#E5E5E0] rounded-2xl p-4 shadow-2xs hover:border-[#5A5A40]/40 transition space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-[#2D2D2A] text-sm truncate">
                      {report.title || reportPeriodLabel(report)}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[11px] text-[#78786E] mt-1">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{reportPeriodLabel(report)}</span>
                    </div>
                  </div>
                  
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E5E5E0]">
                  <button type="button" onClick={() => setViewingReport(report)} className="px-3 py-2 bg-[#5A5A40]/10 hover:bg-[#5A5A40] text-[#5A5A40] hover:text-white rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer transition">
                    <Eye className="w-3.5 h-3.5" /> عرض
                  </button>
                  <button type="button" onClick={() => handleExportPDF(report)} disabled={exportingId === report.id} className="px-3 py-2 bg-white border border-[#E5E5E0] hover:bg-[#F9F8F6] text-[#2D2D2A] rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                    {exportingId === report.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    PDF
                  </button>
                  {!isClient && (
                    <>
                      <button type="button" onClick={() => handleOpenEdit(report)} className="px-3 py-2 bg-white border border-[#E5E5E0] hover:bg-[#F9F8F6] text-[#2D2D2A] rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer">
                        <Edit2 className="w-3.5 h-3.5" /> تعديل
                      </button>
                      <button type="button" onClick={() => setDeletingReportId(report.id)} className="px-3 py-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" /> حذف
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
          )}
        </div>
      )}

      {activeSubPage === 'quarterly' && (
        <QuarterlyReportsSubTab
          quarterlyReports={quarterlyReports}
          clientId={clientId}
          brandName={brandName}
          userRole={userRole}
          onAddQuarterlyReport={onAddQuarterlyReport}
          onUpdateQuarterlyReport={onUpdateQuarterlyReport}
          onDeleteQuarterlyReport={onDeleteQuarterlyReport}
        />
      )}

      {showForm && (
        <div className="fixed inset-0 bg-[#2D2D2A]/60 backdrop-blur-xs z-50 overflow-y-auto p-3 sm:p-5">
          <div className="bg-white border border-[#E5E5E0] rounded-3xl w-full max-w-5xl mx-auto my-2 shadow-2xl overflow-hidden">
            <div className="sticky top-0 z-20 bg-[#F9F8F6] border-b border-[#E5E5E0] p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold text-[#5A5A40] uppercase tracking-wide">
                  {editingReport ? 'Edit Monthly Report' : 'New Monthly Report'}
                </span>
                <h3 className="text-base sm:text-lg font-black text-[#2D2D2A] mt-0.5">
                  {brandName || 'Brand'}
                </h3>
              </div>
              <button type="button" onClick={() => setShowForm(false)} className="p-2 rounded-xl hover:bg-[#E5E5E0] text-[#78786E] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
              <section className="space-y-3">
                <div>
                  <h4 className="font-extrabold text-[#2D2D2A] text-sm">Monthly Report</h4>
                  <p className="text-[11px] text-[#78786E]">Report info</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#5A5A40] mb-1">Report Title (optional)</label>
                    <input
                      type="text"
                      value={reportTitle}
                      onChange={event => setReportTitle(event.target.value)}
                      placeholder="مثال: November Performance"
                      className="w-full bg-white border border-[#E5E5E0] rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-[#5A5A40]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#5A5A40] mb-1">Start Date *</label>
                    <input
                      type="date"
                      value={startDate}
                      required
                      max={endDate || undefined}
                      onChange={event => setStartDate(event.target.value)}
                      className="w-full bg-white border border-[#E5E5E0] rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-[#5A5A40]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#5A5A40] mb-1">End Date *</label>
                    <input
                      type="date"
                      value={endDate}
                      required
                      min={startDate || undefined}
                      onChange={event => setEndDate(event.target.value)}
                      className="w-full bg-white border border-[#E5E5E0] rounded-xl px-3.5 py-2.5 text-xs outline-none focus:border-[#5A5A40]"
                    />
                  </div>
                </div>
              </section>

              {MONTHLY_SECTIONS.map(section => {
                const sectionQuestions = formQuestions.filter(question => question.sectionId === section.id);
                return (
                  <section key={section.id} className="border-t border-[#E5E5E0] pt-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-black text-[#2D2D2A]">{section.title}</h4>
                        <p className="text-[11px] text-[#78786E] mt-0.5">{section.subtitle}</p>
                      </div>
                      {!isClient && (
                        <div className="flex items-center gap-1">
                          <button type="button" onClick={() => handleAddQuestion(section.id)} className="p-1.5 text-[#5A5A40] hover:bg-[#F5F5F0] rounded-lg cursor-pointer" title="إضافة سؤال">
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => handleResetSection(section.id)} className="p-1.5 text-[#78786E] hover:bg-[#F5F5F0] rounded-lg cursor-pointer" title="استعادة الأسئلة الافتراضية">
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {section.id === 'business' && (
                      <div className="bg-[#F9F8F6] border border-[#E5E5E0] rounded-2xl p-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[10px] font-extrabold text-[#5A5A40]">Auto from Client Daily Reports</span>
                            <p className="text-[10px] text-[#8E8E85] mt-0.5">الأرقام دي بتتحدث حسب الفترة المحددة فوق.</p>
                          </div>
                          <span className="text-[10px] font-bold text-[#78786E]">{businessSnapshot.reportCount} reports</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                          {[
                            ['Orders', businessSnapshot.totalOrders],
                            ['Items', businessSnapshot.totalItems],
                            ['Sales', businessSnapshot.totalRevenue !== undefined ? businessSnapshot.totalRevenue.toLocaleString() + ' EGP' : '—'],
                            ['AOV', businessSnapshot.aov !== undefined ? businessSnapshot.aov.toFixed(2) + ' EGP' : '—'],
                            ['Cancelled', businessSnapshot.cancelledOrders],
                            ['Returns', businessSnapshot.returnsCount],
                            ['Top Platform', businessSnapshot.topSalesPlatform || '—']
                          ].map(([label, value]) => (
                            <div key={String(label)} className="bg-white border border-[#E5E5E0] rounded-xl p-2.5">
                              <span className="text-[9px] text-[#8E8E85] font-bold block">{label}</span>
                              <span className="text-xs font-black text-[#2D2D2A] mt-1 block">{String(value ?? '—')}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {addingToSection === section.id && (
                      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-2">
                        <input
                          type="text"
                          value={newQuestionLabel}
                          onChange={event => setNewQuestionLabel(event.target.value)}
                          placeholder="Question title..."
                          className="w-full bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={newQuestionType}
                            onChange={event => setNewQuestionType(event.target.value as 'number' | 'text' | 'textarea')}
                            className="bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs"
                          >
                            <option value="textarea">Long text</option>
                            <option value="text">Short text</option>
                            <option value="number">Number</option>
                          </select>
                          <input
                            type="text"
                            value={newQuestionPlaceholder}
                            onChange={event => setNewQuestionPlaceholder(event.target.value)}
                            placeholder="Placeholder..."
                            className="bg-white border border-amber-300 rounded-xl px-3 py-2 text-xs outline-none"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setAddingToSection(null)} className="px-3 py-1.5 bg-white border border-[#E5E5E0] rounded-xl text-[11px] font-bold cursor-pointer">Cancel</button>
                          <button type="button" onClick={handleSaveNewQuestion} className="px-3 py-1.5 bg-[#5A5A40] text-white rounded-xl text-[11px] font-bold cursor-pointer">Save</button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {sectionQuestions.map(question => {
                        const editing = editingQuestionId === question.id;
                        const value = getQuestionValue(question);
                        return (
                          <div
                            key={question.id}
                            className={'bg-[#F9F8F6] border border-[#E5E5E0] rounded-2xl p-3.5 space-y-2 ' +
                              (question.type === 'textarea' ? 'sm:col-span-2' : '')}
                          >
                            <div className="flex items-start justify-between gap-2">
                              {editing ? (
                                <div className="flex-1 space-y-2">
                                  <input
                                    type="text"
                                    value={editingQuestionLabel}
                                    onChange={event => setEditingQuestionLabel(event.target.value)}
                                    className="w-full bg-white border border-[#5A5A40]/40 rounded-xl px-3 py-2 text-xs font-bold outline-none"
                                  />
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    <select
                                      value={editingQuestionType}
                                      onChange={event => setEditingQuestionType(event.target.value as 'number' | 'text' | 'textarea')}
                                      className="bg-white border border-[#E5E5E0] rounded-xl px-3 py-2 text-xs"
                                    >
                                      <option value="textarea">Long text</option>
                                      <option value="text">Short text</option>
                                      <option value="number">Number</option>
                                    </select>
                                    <input
                                      type="text"
                                      value={editingQuestionPlaceholder}
                                      onChange={event => setEditingQuestionPlaceholder(event.target.value)}
                                      className="bg-white border border-[#E5E5E0] rounded-xl px-3 py-2 text-xs outline-none"
                                      placeholder="Placeholder"
                                    />
                                  </div>
                                </div>
                              ) : (
                                <label className="text-[11px] font-extrabold text-[#2D2D2A] leading-relaxed">{question.label}</label>
                              )}

                              {!isClient && (
                                <div className="flex items-center gap-1 shrink-0">
                                  {editing ? (
                                    <>
                                      <button type="button" onClick={() => handleSaveEditQuestion(question.id)} className="p-1.5 bg-[#5A5A40] text-white rounded-lg cursor-pointer">
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                      <button type="button" onClick={() => setEditingQuestionId(null)} className="p-1.5 bg-white border border-[#E5E5E0] rounded-lg cursor-pointer">
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button type="button" onClick={() => handleStartEditQuestion(question)} className="p-1.5 text-[#78786E] hover:bg-white rounded-lg cursor-pointer">
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button type="button" onClick={() => setDeletingQuestion(question)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer">
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>

                            {!editing && (
                              question.type === 'textarea' ? (
                                <textarea
                                  rows={3}
                                  value={String(value ?? '')}
                                  onChange={event => handleValueChange(question, event.target.value)}
                                  placeholder={question.placeholder || 'اكتب الملخص هنا...'}
                                  className="w-full bg-white border border-[#E5E5E0] rounded-xl p-3 text-xs leading-relaxed outline-none focus:border-[#5A5A40]"
                                />
                              ) : question.type === 'number' ? (
                                <input
                                  type="number"
                                  value={value === '' ? '' : Number(value)}
                                  onChange={event => handleValueChange(question, event.target.value === '' ? '' : Number(event.target.value))}
                                  placeholder={question.placeholder || '0'}
                                  className="w-full bg-white border border-[#E5E5E0] rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-[#5A5A40]"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={String(value ?? '')}
                                  onChange={event => handleValueChange(question, event.target.value)}
                                  placeholder={question.placeholder || ''}
                                  className="w-full bg-white border border-[#E5E5E0] rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:border-[#5A5A40]"
                                />
                              )
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              <div className="border-t border-[#E5E5E0] pt-4 flex justify-end gap-2">
                <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 bg-white border border-[#E5E5E0] rounded-xl text-xs font-extrabold cursor-pointer">
                  Cancel
                </button>
                <button type="submit" className="px-5 py-2.5 bg-[#5A5A40] hover:bg-[#4a4a34] text-white rounded-xl text-xs font-extrabold cursor-pointer">
                  {editingReport ? 'Save Changes' : 'Save Monthly Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {liveViewingReport && (
        <div className="fixed inset-0 bg-[#2D2D2A]/60 backdrop-blur-xs z-50 overflow-y-auto p-3 sm:p-5">
          <div className="bg-white border border-[#E5E5E0] rounded-3xl w-full max-w-5xl mx-auto my-2 shadow-2xl overflow-hidden">
            <div className="bg-[#F9F8F6] border-b border-[#E5E5E0] p-4 sm:p-5 flex items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-extrabold text-[#5A5A40]">{reportPeriodLabel(liveViewingReport)}</span>
                <h3 className="text-base sm:text-lg font-black text-[#2D2D2A] mt-1">
                  {liveViewingReport.title || reportPeriodLabel(liveViewingReport)}
                </h3>
              </div>
              <button type="button" onClick={() => setViewingReport(null)} className="p-2 rounded-xl hover:bg-[#E5E5E0] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {MONTHLY_SECTIONS.map(section => {
                const answers = reportQuestionsForView(liveViewingReport, section.id);
                if (section.id !== 'business' && answers.length === 0) return null;
                return (
                  <section key={section.id} className="space-y-3">
                    <div className="bg-[#5A5A40]/10 border border-[#5A5A40]/20 rounded-2xl p-3">
                      <h4 className="text-sm font-black text-[#2D2D2A]">{section.title}</h4>
                    </div>

                    {section.id === 'business' && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                        {[
                          ['Orders', liveViewingReport.totalOrders ?? '—'],
                          ['Items', liveViewingReport.totalItems ?? '—'],
                          ['Sales', liveViewingReport.totalRevenue !== undefined ? liveViewingReport.totalRevenue.toLocaleString() + ' EGP' : '—'],
                          ['AOV', liveViewingReport.aov ? liveViewingReport.aov + ' EGP' : '—'],
                          ['Cancelled', liveViewingReport.cancelledOrders ?? '—'],
                          ['Returns', liveViewingReport.returnsCount ?? '—'],
                          ['Top Platform', liveViewingReport.topSalesPlatform || '—']
                        ].map(([label, value]) => (
                          <div key={String(label)} className="bg-[#F9F8F6] border border-[#E5E5E0] rounded-xl p-2.5">
                            <span className="text-[9px] text-[#8E8E85] font-bold block">{label}</span>
                            <span className="text-xs font-black text-[#2D2D2A] mt-1 block">{String(value)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {section.id === 'business' && <p className="text-[10px] text-[#78786E]">الأرقام مرتبطة تلقائيًا بتقارير العميل اليومية للفترة المحددة.</p>}
                    {answers.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {answers.map(answer => (
                          <div key={answer.id} className="bg-white border border-[#E5E5E0] rounded-2xl p-3.5 sm:col-span-2">
                            <span className="text-[10px] font-extrabold text-[#8E8E85]">{answer.question}</span>
                            <p className="text-xs text-[#2D2D2A] font-bold mt-1 whitespace-pre-line leading-relaxed">{String(answer.answer)}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>

            <div className="bg-[#F9F8F6] border-t border-[#E5E5E0] p-4 flex justify-between gap-2">
              <button type="button" onClick={() => handleExportPDF(liveViewingReport)} className="px-4 py-2 bg-[#5A5A40] text-white rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer">
                <Download className="w-4 h-4" />
                PDF
              </button>
              <button type="button" onClick={() => setViewingReport(null)} className="px-4 py-2 bg-white border border-[#E5E5E0] rounded-xl text-xs font-extrabold cursor-pointer">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingReportId && (
        <div className="fixed inset-0 bg-[#2D2D2A]/60 backdrop-blur-xs z-[70] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E5E0] rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h3 className="font-extrabold text-base text-[#2D2D2A]">حذف التقرير الشهري؟</h3>
            <p className="text-xs text-[#78786E]">سيتم حذف التقرير نهائيًا.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeletingReportId(null)} className="px-4 py-2 bg-white border border-[#E5E5E0] rounded-xl text-xs font-bold cursor-pointer">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (onDeleteReport) onDeleteReport(deletingReportId);
                  setDeletingReportId(null);
                }}
                className="px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-extrabold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {deletingQuestion && (
        <div className="fixed inset-0 bg-[#2D2D2A]/60 backdrop-blur-xs z-[80] flex items-center justify-center p-4">
          <div className="bg-white border border-[#E5E5E0] rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h3 className="font-extrabold text-base text-[#2D2D2A]">حذف السؤال؟</h3>
            <p className="text-xs text-[#78786E]">{deletingQuestion.label}</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeletingQuestion(null)} className="px-4 py-2 bg-white border border-[#E5E5E0] rounded-xl text-xs font-bold cursor-pointer">Cancel</button>
              <button type="button" onClick={confirmDeleteQuestion} className="px-4 py-2 bg-rose-600 text-white rounded-xl text-xs font-extrabold cursor-pointer">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
