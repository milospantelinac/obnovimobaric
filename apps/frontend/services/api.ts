import type {
  AdminCategory,
  AdminOrganization,
  AdminOverview,
  AdminProject,
  AdminProjectRow,
  AdminProvider,
  AdminReport,
  AdminStatistics,
  AdminUserRow,
  AdminVerification,
  AdminVisit,
  AdminWaitingOffers,
  AuditLogEntry,
  BulkOfferResult,
  CategoryInfo,
  CategorySummary,
  DirectoryRequirement,
  DonorOffer,
  InitiativeInfo,
  OrganizationCard,
  OwnerContribution,
  OwnerImage,
  OwnerOffer,
  OwnerProject,
  OwnerProjectSummary,
  OwnerProjectUpdate,
  OwnerRequirement,
  OwnOrganization,
  OwnProvider,
  Paginated,
  PersonalDataExport,
  ProjectCard,
  ProjectDetail,
  ProviderCard,
  PublicOrganization,
  PublicProjectUpdate,
  PublicStatistics,
  RequirementType,
  RevealedContact,
  SessionInfo,
  SessionUser,
  SitemapEntry,
  UserProfile,
  VisitSummary,
} from '@obnovimo/shared';
// Only types: the validation library isn't part of the public pages.
import type {
  BulkOfferInput,
  CategoryInput,
  ChangeEmailInput,
  ChangePasswordInput,
  ConfirmContributionInput,
  CreateProjectInput,
  DamageVerificationInput,
  HideContentInput,
  LoginInput,
  ModerateProjectInput,
  ModerateUserInput,
  OfferInput,
  OrderImagesInput,
  OrganizationInput,
  ProjectActionInput,
  ProjectContactInput,
  ProjectDraftInput,
  ProjectUpdateInput,
  ProviderInput,
  RedactProjectInput,
  RedactRequirementInput,
  RegisterInput,
  ReportInput,
  RequirementInput,
  ResetPasswordInput,
  RespondToOfferInput,
  ReviewOrganizationInput,
  UpdateImageInput,
  UpdateProfileInput,
  UpdateReportInput,
  UrgencyDecisionInput,
  VisitInput,
} from '@obnovimo/shared/schemas';
import type { HttpClient, Query } from './http';

/** Every endpoint of the REST API that the site uses, in one place and with types. */
export function createApi(http: HttpClient) {
  return {
    initiative: () => http.get<InitiativeInfo>('/initiative'),
    statistics: () => http.get<PublicStatistics>('/statistics'),
    categories: (type?: RequirementType) =>
      http.get<CategoryInfo[]>('/categories', { type: type?.toLowerCase() }),
    report: (input: ReportInput) => http.form.post('/reports', input),
    visit: (input: VisitInput) => http.post('/visits', input),

    auth: {
      me: () => http.get<SessionUser>('/auth/me'),
      register: (input: RegisterInput) => http.form.post<SessionUser>('/auth/register', input),
      login: (input: LoginInput) => http.form.post<SessionUser>('/auth/login', input),
      logout: () => http.post('/auth/logout'),
      verifyEmail: (token: string) => http.post('/auth/verify-email', { token }),
      resendVerification: () => http.post('/auth/resend-verification'),
      changeEmail: (input: ChangeEmailInput) =>
        http.form.post<SessionUser>('/auth/change-email', input),
      forgotPassword: (email: string) => http.form.post('/auth/forgot-password', { email }),
      resetPassword: (input: ResetPasswordInput) => http.form.post('/auth/reset-password', input),
      changePassword: (input: ChangePasswordInput) =>
        http.form.post('/auth/change-password', input),
      sessions: () => http.get<SessionInfo[]>('/auth/sessions'),
      endSession: (id: string) => http.delete(`/auth/sessions/${id}`),
      endOtherSessions: () => http.delete('/auth/sessions'),
    },

    users: {
      me: () => http.get<UserProfile>('/users/me'),
      update: (input: UpdateProfileInput) => http.form.put<UserProfile>('/users/me', input),
      exportData: () => http.get<PersonalDataExport>('/users/me/export'),
      setReminders: (enabled: boolean) => http.put<UserProfile>('/users/me/reminders', { enabled }),
      requestDeletion: (password: string) =>
        http.form.post<SessionUser>('/users/me/deletion', { password }),
      cancelDeletion: () => http.delete<SessionUser>('/users/me/deletion'),
    },

    projects: {
      list: (query: Query) => http.get<Paginated<ProjectCard>>('/projects', query),
      get: (slug: string) => http.get<ProjectDetail>(`/projects/${encodeURIComponent(slug)}`),
      updates: (id: string, page: number) =>
        http.get<Paginated<PublicProjectUpdate>>(`/projects/${id}/updates`, { page }),
      sitemap: () => http.get<SitemapEntry[]>('/projects/sitemap'),
      revealContact: (id: string) => http.post<RevealedContact>(`/projects/${id}/contact/reveal`),

      mine: () => http.get<OwnerProjectSummary[]>('/projects/mine'),
      manage: (id: string) => http.get<OwnerProject>(`/projects/${id}/manage`),
      create: (input: CreateProjectInput) => http.form.post<OwnerProject>('/projects', input),
      update: (id: string, input: ProjectDraftInput) =>
        http.form.put<OwnerProject>(`/projects/${id}`, input),
      deleteDraft: (id: string) => http.delete(`/projects/${id}`),
      transition: (id: string, input: ProjectActionInput) =>
        http.form.post<OwnerProject>(`/projects/${id}/transition`, input),
      updateContact: (id: string, input: ProjectContactInput) =>
        http.form.put<OwnerProject>(`/projects/${id}/contact`, input),
      withdrawPhone: (id: string) => http.delete<OwnerProject>(`/projects/${id}/contact/phone`),
      ownUpdates: (id: string, page: number) =>
        http.get<Paginated<OwnerProjectUpdate>>(`/projects/${id}/manage/updates`, { page }),
      addUpdate: (id: string, input: ProjectUpdateInput) =>
        http.form.post<PublicProjectUpdate>(`/projects/${id}/updates`, input),
      deleteUpdate: (id: string, updateId: string) =>
        http.delete(`/projects/${id}/updates/${updateId}`),
      offers: (id: string, page: number) =>
        http.get<Paginated<OwnerOffer>>(`/projects/${id}/offers`, { page }),
      contributions: (id: string, page: number) =>
        http.get<Paginated<OwnerContribution>>(`/projects/${id}/contributions`, { page }),

      uploadImage: (id: string, form: FormData, onProgress?: (share: number) => void) =>
        http.upload<OwnerImage>(`/projects/${id}/images`, form, onProgress),
      orderImages: (id: string, input: OrderImagesInput) =>
        http.put<OwnerImage[]>(`/projects/${id}/images/order`, input),
      updateImage: (id: string, imageId: string, input: UpdateImageInput) =>
        http.form.patch<OwnerImage>(`/projects/${id}/images/${imageId}`, input),
      deleteImage: (id: string, imageId: string) =>
        http.delete(`/projects/${id}/images/${imageId}`),
    },

    requirements: {
      all: () => http.get<DirectoryRequirement[]>('/requirements/all'),
      materials: (query: Query) =>
        http.get<Paginated<DirectoryRequirement>>('/requirements/materials', query),
      services: (query: Query) =>
        http.get<Paginated<DirectoryRequirement>>('/requirements/services', query),
      materialSummary: () => http.get<CategorySummary[]>('/requirements/materials/summary'),
      serviceSummary: () => http.get<CategorySummary[]>('/requirements/services/summary'),
      create: (projectId: string, input: RequirementInput) =>
        http.form.post<OwnerRequirement>(`/projects/${projectId}/requirements`, input),
      update: (id: string, input: RequirementInput) =>
        http.form.put<OwnerRequirement>(`/requirements/${id}`, input),
      delete: (id: string) => http.delete(`/requirements/${id}`),
      cancel: (id: string) => http.post<OwnerRequirement>(`/requirements/${id}/cancel`),
      reopen: (id: string) => http.post<OwnerRequirement>(`/requirements/${id}/reopen`),
      setArranged: (id: string, arranged: boolean) =>
        http.post<OwnerRequirement>(`/requirements/${id}/arrangement`, { arranged }),
      offer: (id: string, input: OfferInput) => http.form.post(`/requirements/${id}/offers`, input),
      confirm: (id: string, input: ConfirmContributionInput) =>
        http.form.post<OwnerContribution>(`/requirements/${id}/contributions`, input),
    },

    offers: {
      mine: (page: number) => http.get<Paginated<DonorOffer>>('/offers/mine', { page }),
      createMany: (input: BulkOfferInput) => http.form.post<BulkOfferResult>('/offers/bulk', input),
      cancelByToken: (token: string) => http.post('/offers/cancel', { token }),
      cancel: (id: string) => http.post(`/offers/${id}/cancel`),
      respond: (id: string, input: RespondToOfferInput) =>
        http.form.post<OwnerOffer>(`/offers/${id}/respond`, input),
    },

    voidContribution: (id: string, reason: string) =>
      http.form.post<OwnerContribution>(`/contributions/${id}/void`, { reason }),

    organizations: {
      list: (page: number) => http.get<Paginated<OrganizationCard>>('/organizations', { page }),
      get: (slug: string) =>
        http.get<PublicOrganization>(`/organizations/${encodeURIComponent(slug)}`),
      mine: () => http.get<OwnOrganization>('/organizations/mine'),
      save: (input: OrganizationInput) =>
        http.form.put<OwnOrganization>('/organizations/mine', input),
      uploadLogo: (form: FormData) =>
        http.upload<OwnOrganization>('/organizations/mine/logo', form),
      deleteLogo: () => http.delete<OwnOrganization>('/organizations/mine/logo'),
    },

    providers: {
      list: (query: Query) => http.get<Paginated<ProviderCard>>('/providers', query),
      get: (id: string) => http.get<ProviderCard>(`/providers/${encodeURIComponent(id)}`),
      revealContact: (id: string) => http.post<RevealedContact>(`/providers/${id}/contact/reveal`),
      mine: () => http.get<OwnProvider>('/providers/mine'),
      save: (input: ProviderInput) => http.form.put<OwnProvider>('/providers/mine', input),
      setActive: (isActive: boolean) => http.patch<OwnProvider>('/providers/mine', { isActive }),
      remove: () => http.delete('/providers/mine'),
    },

    admin: {
      overview: () => http.get<AdminOverview>('/admin/overview'),
      statistics: () => http.get<AdminStatistics>('/admin/statistics'),
      waitingOffers: () => http.get<AdminWaitingOffers[]>('/admin/waiting-offers'),
      projects: (query: Query) => http.get<Paginated<AdminProjectRow>>('/admin/projects', query),
      project: (id: string) => http.get<AdminProject>(`/admin/projects/${id}`),
      moderate: (id: string, input: ModerateProjectInput) =>
        http.form.post<AdminProject>(`/admin/projects/${id}/moderate`, input),
      markReviewed: (id: string) => http.post<AdminProject>(`/admin/projects/${id}/reviewed`),
      redact: (id: string, input: RedactProjectInput) =>
        http.form.put<AdminProject>(`/admin/projects/${id}/redaction`, input),
      removeContact: (id: string, reason: string) =>
        http.form.post<AdminProject>(`/admin/projects/${id}/remove-contact`, { reason }),
      verifyDamage: (id: string, input: DamageVerificationInput) =>
        http.form.put<AdminProject>(`/admin/projects/${id}/damage-verification`, input),
      redactRequirement: (id: string, input: RedactRequirementInput) =>
        http.form.put(`/admin/requirements/${id}/redaction`, input),
      decideUrgency: (id: string, input: UrgencyDecisionInput) =>
        http.form.post(`/admin/requirements/${id}/urgency`, input),
      hideImage: (id: string, input: HideContentInput) =>
        http.form.post(`/admin/images/${id}/visibility`, input),
      hideUpdate: (id: string, input: HideContentInput) =>
        http.form.post(`/admin/updates/${id}/visibility`, input),
      verifications: (page: number) =>
        http.get<Paginated<AdminVerification>>('/admin/verifications', { page }),
      users: (query: Query) => http.get<Paginated<AdminUserRow>>('/admin/users', query),
      moderateUser: (id: string, input: ModerateUserInput) =>
        http.form.post(`/admin/users/${id}/moderate`, input),
      organizations: (query: Query) =>
        http.get<Paginated<AdminOrganization>>('/admin/organizations', query),
      reviewOrganization: (id: string, input: ReviewOrganizationInput) =>
        http.form.post(`/admin/organizations/${id}/review`, input),
      providers: (query: Query) => http.get<Paginated<AdminProvider>>('/admin/providers', query),
      reviewProvider: (id: string, input: ReviewOrganizationInput) =>
        http.form.post(`/admin/providers/${id}/review`, input),
      visits: (query: Query) => http.get<Paginated<AdminVisit>>('/admin/visits', query),
      visitSummary: (query: Query) => http.get<VisitSummary>('/admin/visits/summary', query),
      categories: () => http.get<AdminCategory[]>('/admin/categories'),
      createCategory: (input: CategoryInput) => http.form.post('/admin/categories', input),
      updateCategory: (id: string, input: CategoryInput) =>
        http.form.put(`/admin/categories/${id}`, input),
      reports: (query: Query) => http.get<Paginated<AdminReport>>('/admin/reports', query),
      updateReport: (id: string, input: UpdateReportInput) =>
        http.form.patch(`/admin/reports/${id}`, input),
      retryNotifications: () => http.post('/admin/notifications/retry'),
      auditLog: (query: Query) => http.get<Paginated<AuditLogEntry>>('/admin/audit-log', query),
    },
  };
}

export type Api = ReturnType<typeof createApi>;
