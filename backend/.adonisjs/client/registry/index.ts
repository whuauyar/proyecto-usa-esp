/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'logos.show': {
    methods: ["GET","HEAD"],
    pattern: '/companies/:id/logo',
    tokens: [[0,"companies"],[1,"id"],[0,"logo"]],
    types: placeholder as Registry['logos.show']['types'],
  },
  'job_photos.file': {
    methods: ["GET","HEAD"],
    pattern: '/job-photos/:id/file',
    tokens: [[0,"job-photos"],[1,"id"],[0,"file"]],
    types: placeholder as Registry['job_photos.file']['types'],
  },
  'public.public.company': {
    methods: ["GET","HEAD"],
    pattern: '/public/companies/:slug',
    tokens: [[0,"public"],[0,"companies"],[1,"slug"]],
    types: placeholder as Registry['public.public.company']['types'],
  },
  'public.public.photos': {
    methods: ["GET","HEAD"],
    pattern: '/public/companies/:slug/photos',
    tokens: [[0,"public"],[0,"companies"],[1,"slug"],[0,"photos"]],
    types: placeholder as Registry['public.public.photos']['types'],
  },
  'public.public.contact': {
    methods: ["POST"],
    pattern: '/public/companies/:slug/contact',
    tokens: [[0,"public"],[0,"companies"],[1,"slug"],[0,"contact"]],
    types: placeholder as Registry['public.public.contact']['types'],
  },
  'public.public.rate': {
    methods: ["POST"],
    pattern: '/public/companies/:slug/jobs/:jobId/ratings',
    tokens: [[0,"public"],[0,"companies"],[1,"slug"],[0,"jobs"],[1,"jobId"],[0,"ratings"]],
    types: placeholder as Registry['public.public.rate']['types'],
  },
  'public.public.photo_file': {
    methods: ["GET","HEAD"],
    pattern: '/public/photos/:id',
    tokens: [[0,"public"],[0,"photos"],[1,"id"]],
    types: placeholder as Registry['public.public.photo_file']['types'],
  },
  'public.hero.file': {
    methods: ["GET","HEAD"],
    pattern: '/public/companies/:slug/hero/:slot',
    tokens: [[0,"public"],[0,"companies"],[1,"slug"],[0,"hero"],[1,"slot"]],
    types: placeholder as Registry['public.hero.file']['types'],
  },
  'auth.login': {
    methods: ["POST"],
    pattern: '/auth/login',
    tokens: [[0,"auth"],[0,"login"]],
    types: placeholder as Registry['auth.login']['types'],
  },
  'auth.logout': {
    methods: ["POST"],
    pattern: '/auth/logout',
    tokens: [[0,"auth"],[0,"logout"]],
    types: placeholder as Registry['auth.logout']['types'],
  },
  'auth.me': {
    methods: ["GET","HEAD"],
    pattern: '/auth/me',
    tokens: [[0,"auth"],[0,"me"]],
    types: placeholder as Registry['auth.me']['types'],
  },
  'admin.companies.index': {
    methods: ["GET","HEAD"],
    pattern: '/admin/companies',
    tokens: [[0,"admin"],[0,"companies"]],
    types: placeholder as Registry['admin.companies.index']['types'],
  },
  'admin.companies.store': {
    methods: ["POST"],
    pattern: '/admin/companies',
    tokens: [[0,"admin"],[0,"companies"]],
    types: placeholder as Registry['admin.companies.store']['types'],
  },
  'admin.companies.show': {
    methods: ["GET","HEAD"],
    pattern: '/admin/companies/:id',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"]],
    types: placeholder as Registry['admin.companies.show']['types'],
  },
  'admin.companies.update': {
    methods: ["PUT","PATCH"],
    pattern: '/admin/companies/:id',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"]],
    types: placeholder as Registry['admin.companies.update']['types'],
  },
  'admin.companies.destroy': {
    methods: ["DELETE"],
    pattern: '/admin/companies/:id',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"]],
    types: placeholder as Registry['admin.companies.destroy']['types'],
  },
  'admin.logos.store': {
    methods: ["POST"],
    pattern: '/admin/companies/:id/logo',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"logo"]],
    types: placeholder as Registry['admin.logos.store']['types'],
  },
  'admin.logos.destroy': {
    methods: ["DELETE"],
    pattern: '/admin/companies/:id/logo',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"logo"]],
    types: placeholder as Registry['admin.logos.destroy']['types'],
  },
  'admin.hero.show': {
    methods: ["GET","HEAD"],
    pattern: '/admin/companies/:id/hero',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"hero"]],
    types: placeholder as Registry['admin.hero.show']['types'],
  },
  'admin.hero.photos': {
    methods: ["GET","HEAD"],
    pattern: '/admin/companies/:id/hero/photos',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"hero"],[0,"photos"]],
    types: placeholder as Registry['admin.hero.photos']['types'],
  },
  'admin.hero.update': {
    methods: ["PATCH"],
    pattern: '/admin/companies/:id/hero',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"hero"]],
    types: placeholder as Registry['admin.hero.update']['types'],
  },
  'admin.hero.upload': {
    methods: ["POST"],
    pattern: '/admin/companies/:id/hero/:slot',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"hero"],[1,"slot"]],
    types: placeholder as Registry['admin.hero.upload']['types'],
  },
  'admin.hero.destroy': {
    methods: ["DELETE"],
    pattern: '/admin/companies/:id/hero/:slot',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"hero"],[1,"slot"]],
    types: placeholder as Registry['admin.hero.destroy']['types'],
  },
  'admin.admin_document_texts.index': {
    methods: ["GET","HEAD"],
    pattern: '/admin/companies/:id/document-texts',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"document-texts"]],
    types: placeholder as Registry['admin.admin_document_texts.index']['types'],
  },
  'admin.admin_document_texts.update': {
    methods: ["PUT"],
    pattern: '/admin/companies/:id/document-texts',
    tokens: [[0,"admin"],[0,"companies"],[1,"id"],[0,"document-texts"]],
    types: placeholder as Registry['admin.admin_document_texts.update']['types'],
  },
  'admin.companies.users.index': {
    methods: ["GET","HEAD"],
    pattern: '/admin/companies/:companyId/users',
    tokens: [[0,"admin"],[0,"companies"],[1,"companyId"],[0,"users"]],
    types: placeholder as Registry['admin.companies.users.index']['types'],
  },
  'admin.companies.users.store': {
    methods: ["POST"],
    pattern: '/admin/companies/:companyId/users',
    tokens: [[0,"admin"],[0,"companies"],[1,"companyId"],[0,"users"]],
    types: placeholder as Registry['admin.companies.users.store']['types'],
  },
  'admin.companies.users.show': {
    methods: ["GET","HEAD"],
    pattern: '/admin/companies/:companyId/users/:id',
    tokens: [[0,"admin"],[0,"companies"],[1,"companyId"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['admin.companies.users.show']['types'],
  },
  'admin.companies.users.update': {
    methods: ["PUT","PATCH"],
    pattern: '/admin/companies/:companyId/users/:id',
    tokens: [[0,"admin"],[0,"companies"],[1,"companyId"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['admin.companies.users.update']['types'],
  },
  'admin.companies.users.destroy': {
    methods: ["DELETE"],
    pattern: '/admin/companies/:companyId/users/:id',
    tokens: [[0,"admin"],[0,"companies"],[1,"companyId"],[0,"users"],[1,"id"]],
    types: placeholder as Registry['admin.companies.users.destroy']['types'],
  },
  'company.company.show': {
    methods: ["GET","HEAD"],
    pattern: '/company',
    tokens: [[0,"company"]],
    types: placeholder as Registry['company.company.show']['types'],
  },
  'company.document_texts.index': {
    methods: ["GET","HEAD"],
    pattern: '/company/document-texts',
    tokens: [[0,"company"],[0,"document-texts"]],
    types: placeholder as Registry['company.document_texts.index']['types'],
  },
  'company.document_texts.update': {
    methods: ["PUT"],
    pattern: '/company/document-texts',
    tokens: [[0,"company"],[0,"document-texts"]],
    types: placeholder as Registry['company.document_texts.update']['types'],
  },
  'company.summary.show': {
    methods: ["GET","HEAD"],
    pattern: '/company/summary',
    tokens: [[0,"company"],[0,"summary"]],
    types: placeholder as Registry['company.summary.show']['types'],
  },
  'company.company.update_settings': {
    methods: ["PATCH"],
    pattern: '/company/settings',
    tokens: [[0,"company"],[0,"settings"]],
    types: placeholder as Registry['company.company.update_settings']['types'],
  },
  'company.hero.show': {
    methods: ["GET","HEAD"],
    pattern: '/company/hero',
    tokens: [[0,"company"],[0,"hero"]],
    types: placeholder as Registry['company.hero.show']['types'],
  },
  'company.hero.photos': {
    methods: ["GET","HEAD"],
    pattern: '/company/hero/photos',
    tokens: [[0,"company"],[0,"hero"],[0,"photos"]],
    types: placeholder as Registry['company.hero.photos']['types'],
  },
  'company.hero.update': {
    methods: ["PATCH"],
    pattern: '/company/hero',
    tokens: [[0,"company"],[0,"hero"]],
    types: placeholder as Registry['company.hero.update']['types'],
  },
  'company.hero.upload': {
    methods: ["POST"],
    pattern: '/company/hero/:slot',
    tokens: [[0,"company"],[0,"hero"],[1,"slot"]],
    types: placeholder as Registry['company.hero.upload']['types'],
  },
  'company.hero.destroy': {
    methods: ["DELETE"],
    pattern: '/company/hero/:slot',
    tokens: [[0,"company"],[0,"hero"],[1,"slot"]],
    types: placeholder as Registry['company.hero.destroy']['types'],
  },
  'customers.index': {
    methods: ["GET","HEAD"],
    pattern: '/customers',
    tokens: [[0,"customers"]],
    types: placeholder as Registry['customers.index']['types'],
  },
  'customers.store': {
    methods: ["POST"],
    pattern: '/customers',
    tokens: [[0,"customers"]],
    types: placeholder as Registry['customers.store']['types'],
  },
  'customers.show': {
    methods: ["GET","HEAD"],
    pattern: '/customers/:id',
    tokens: [[0,"customers"],[1,"id"]],
    types: placeholder as Registry['customers.show']['types'],
  },
  'customers.update': {
    methods: ["PUT","PATCH"],
    pattern: '/customers/:id',
    tokens: [[0,"customers"],[1,"id"]],
    types: placeholder as Registry['customers.update']['types'],
  },
  'customers.destroy': {
    methods: ["DELETE"],
    pattern: '/customers/:id',
    tokens: [[0,"customers"],[1,"id"]],
    types: placeholder as Registry['customers.destroy']['types'],
  },
  'jobs.index': {
    methods: ["GET","HEAD"],
    pattern: '/jobs',
    tokens: [[0,"jobs"]],
    types: placeholder as Registry['jobs.index']['types'],
  },
  'jobs.store': {
    methods: ["POST"],
    pattern: '/jobs',
    tokens: [[0,"jobs"]],
    types: placeholder as Registry['jobs.store']['types'],
  },
  'jobs.show': {
    methods: ["GET","HEAD"],
    pattern: '/jobs/:id',
    tokens: [[0,"jobs"],[1,"id"]],
    types: placeholder as Registry['jobs.show']['types'],
  },
  'jobs.update': {
    methods: ["PUT","PATCH"],
    pattern: '/jobs/:id',
    tokens: [[0,"jobs"],[1,"id"]],
    types: placeholder as Registry['jobs.update']['types'],
  },
  'jobs.destroy': {
    methods: ["DELETE"],
    pattern: '/jobs/:id',
    tokens: [[0,"jobs"],[1,"id"]],
    types: placeholder as Registry['jobs.destroy']['types'],
  },
  'jobs.store_photo': {
    methods: ["POST"],
    pattern: '/jobs/:id/photos',
    tokens: [[0,"jobs"],[1,"id"],[0,"photos"]],
    types: placeholder as Registry['jobs.store_photo']['types'],
  },
  'jobs.update_photo': {
    methods: ["PATCH"],
    pattern: '/jobs/:id/photos/:photoId',
    tokens: [[0,"jobs"],[1,"id"],[0,"photos"],[1,"photoId"]],
    types: placeholder as Registry['jobs.update_photo']['types'],
  },
  'jobs.destroy_photo': {
    methods: ["DELETE"],
    pattern: '/jobs/:id/photos/:photoId',
    tokens: [[0,"jobs"],[1,"id"],[0,"photos"],[1,"photoId"]],
    types: placeholder as Registry['jobs.destroy_photo']['types'],
  },
  'estimates.defaults': {
    methods: ["GET","HEAD"],
    pattern: '/estimates/defaults',
    tokens: [[0,"estimates"],[0,"defaults"]],
    types: placeholder as Registry['estimates.defaults']['types'],
  },
  'estimates.export_many': {
    methods: ["POST"],
    pattern: '/estimates/export',
    tokens: [[0,"estimates"],[0,"export"]],
    types: placeholder as Registry['estimates.export_many']['types'],
  },
  'estimates.index': {
    methods: ["GET","HEAD"],
    pattern: '/estimates',
    tokens: [[0,"estimates"]],
    types: placeholder as Registry['estimates.index']['types'],
  },
  'estimates.store': {
    methods: ["POST"],
    pattern: '/estimates',
    tokens: [[0,"estimates"]],
    types: placeholder as Registry['estimates.store']['types'],
  },
  'estimates.show': {
    methods: ["GET","HEAD"],
    pattern: '/estimates/:id',
    tokens: [[0,"estimates"],[1,"id"]],
    types: placeholder as Registry['estimates.show']['types'],
  },
  'estimates.update': {
    methods: ["PUT","PATCH"],
    pattern: '/estimates/:id',
    tokens: [[0,"estimates"],[1,"id"]],
    types: placeholder as Registry['estimates.update']['types'],
  },
  'estimates.destroy': {
    methods: ["DELETE"],
    pattern: '/estimates/:id',
    tokens: [[0,"estimates"],[1,"id"]],
    types: placeholder as Registry['estimates.destroy']['types'],
  },
  'estimates.status': {
    methods: ["POST"],
    pattern: '/estimates/:id/status',
    tokens: [[0,"estimates"],[1,"id"],[0,"status"]],
    types: placeholder as Registry['estimates.status']['types'],
  },
  'estimates.generate_invoice': {
    methods: ["POST"],
    pattern: '/estimates/:id/invoice',
    tokens: [[0,"estimates"],[1,"id"],[0,"invoice"]],
    types: placeholder as Registry['estimates.generate_invoice']['types'],
  },
  'estimates.pdf': {
    methods: ["GET","HEAD"],
    pattern: '/estimates/:id/pdf',
    tokens: [[0,"estimates"],[1,"id"],[0,"pdf"]],
    types: placeholder as Registry['estimates.pdf']['types'],
  },
  'estimates.xlsx': {
    methods: ["GET","HEAD"],
    pattern: '/estimates/:id/xlsx',
    tokens: [[0,"estimates"],[1,"id"],[0,"xlsx"]],
    types: placeholder as Registry['estimates.xlsx']['types'],
  },
  'estimates.copy': {
    methods: ["POST"],
    pattern: '/estimates/:id/copy',
    tokens: [[0,"estimates"],[1,"id"],[0,"copy"]],
    types: placeholder as Registry['estimates.copy']['types'],
  },
  'estimates.void': {
    methods: ["POST"],
    pattern: '/estimates/:id/void',
    tokens: [[0,"estimates"],[1,"id"],[0,"void"]],
    types: placeholder as Registry['estimates.void']['types'],
  },
  'estimate_template.show': {
    methods: ["GET","HEAD"],
    pattern: '/templates/estimate',
    tokens: [[0,"templates"],[0,"estimate"]],
    types: placeholder as Registry['estimate_template.show']['types'],
  },
  'estimate_template.upload': {
    methods: ["POST"],
    pattern: '/templates/estimate',
    tokens: [[0,"templates"],[0,"estimate"]],
    types: placeholder as Registry['estimate_template.upload']['types'],
  },
  'estimate_template.destroy': {
    methods: ["DELETE"],
    pattern: '/templates/estimate',
    tokens: [[0,"templates"],[0,"estimate"]],
    types: placeholder as Registry['estimate_template.destroy']['types'],
  },
  'estimate_template.download': {
    methods: ["GET","HEAD"],
    pattern: '/templates/estimate/download',
    tokens: [[0,"templates"],[0,"estimate"],[0,"download"]],
    types: placeholder as Registry['estimate_template.download']['types'],
  },
  'invoices.index': {
    methods: ["GET","HEAD"],
    pattern: '/invoices',
    tokens: [[0,"invoices"]],
    types: placeholder as Registry['invoices.index']['types'],
  },
  'invoices.show': {
    methods: ["GET","HEAD"],
    pattern: '/invoices/:id',
    tokens: [[0,"invoices"],[1,"id"]],
    types: placeholder as Registry['invoices.show']['types'],
  },
  'invoices.update': {
    methods: ["PUT","PATCH"],
    pattern: '/invoices/:id',
    tokens: [[0,"invoices"],[1,"id"]],
    types: placeholder as Registry['invoices.update']['types'],
  },
  'invoices.destroy': {
    methods: ["DELETE"],
    pattern: '/invoices/:id',
    tokens: [[0,"invoices"],[1,"id"]],
    types: placeholder as Registry['invoices.destroy']['types'],
  },
  'invoices.status': {
    methods: ["POST"],
    pattern: '/invoices/:id/status',
    tokens: [[0,"invoices"],[1,"id"],[0,"status"]],
    types: placeholder as Registry['invoices.status']['types'],
  },
  'invoices.pdf': {
    methods: ["GET","HEAD"],
    pattern: '/invoices/:id/pdf',
    tokens: [[0,"invoices"],[1,"id"],[0,"pdf"]],
    types: placeholder as Registry['invoices.pdf']['types'],
  },
  'contacts.index': {
    methods: ["GET","HEAD"],
    pattern: '/contacts',
    tokens: [[0,"contacts"]],
    types: placeholder as Registry['contacts.index']['types'],
  },
  'contacts.status': {
    methods: ["POST"],
    pattern: '/contacts/:id/status',
    tokens: [[0,"contacts"],[1,"id"],[0,"status"]],
    types: placeholder as Registry['contacts.status']['types'],
  },
  'portfolio.categories': {
    methods: ["GET","HEAD"],
    pattern: '/portfolio/categories',
    tokens: [[0,"portfolio"],[0,"categories"]],
    types: placeholder as Registry['portfolio.categories']['types'],
  },
  'portfolio.store_category': {
    methods: ["POST"],
    pattern: '/portfolio/categories',
    tokens: [[0,"portfolio"],[0,"categories"]],
    types: placeholder as Registry['portfolio.store_category']['types'],
  },
  'portfolio.reorder': {
    methods: ["POST"],
    pattern: '/portfolio/categories/reorder',
    tokens: [[0,"portfolio"],[0,"categories"],[0,"reorder"]],
    types: placeholder as Registry['portfolio.reorder']['types'],
  },
  'portfolio.update_category': {
    methods: ["PATCH"],
    pattern: '/portfolio/categories/:id',
    tokens: [[0,"portfolio"],[0,"categories"],[1,"id"]],
    types: placeholder as Registry['portfolio.update_category']['types'],
  },
  'portfolio.destroy_category': {
    methods: ["DELETE"],
    pattern: '/portfolio/categories/:id',
    tokens: [[0,"portfolio"],[0,"categories"],[1,"id"]],
    types: placeholder as Registry['portfolio.destroy_category']['types'],
  },
  'portfolio.photos': {
    methods: ["GET","HEAD"],
    pattern: '/portfolio/photos',
    tokens: [[0,"portfolio"],[0,"photos"]],
    types: placeholder as Registry['portfolio.photos']['types'],
  },
  'portfolio.bulk': {
    methods: ["POST"],
    pattern: '/portfolio/photos/bulk',
    tokens: [[0,"portfolio"],[0,"photos"],[0,"bulk"]],
    types: placeholder as Registry['portfolio.bulk']['types'],
  },
  'ratings.index': {
    methods: ["GET","HEAD"],
    pattern: '/ratings',
    tokens: [[0,"ratings"]],
    types: placeholder as Registry['ratings.index']['types'],
  },
  'ratings.approve': {
    methods: ["POST"],
    pattern: '/ratings/:id/approve',
    tokens: [[0,"ratings"],[1,"id"],[0,"approve"]],
    types: placeholder as Registry['ratings.approve']['types'],
  },
  'ratings.hide': {
    methods: ["POST"],
    pattern: '/ratings/:id/hide',
    tokens: [[0,"ratings"],[1,"id"],[0,"hide"]],
    types: placeholder as Registry['ratings.hide']['types'],
  },
  'ratings.destroy': {
    methods: ["DELETE"],
    pattern: '/ratings/:id',
    tokens: [[0,"ratings"],[1,"id"]],
    types: placeholder as Registry['ratings.destroy']['types'],
  },
  'dev_mails.index': {
    methods: ["GET","HEAD"],
    pattern: '/dev/mails',
    tokens: [[0,"dev"],[0,"mails"]],
    types: placeholder as Registry['dev_mails.index']['types'],
  },
  'dev_mails.show': {
    methods: ["GET","HEAD"],
    pattern: '/dev/mails/:id',
    tokens: [[0,"dev"],[0,"mails"],[1,"id"]],
    types: placeholder as Registry['dev_mails.show']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}
