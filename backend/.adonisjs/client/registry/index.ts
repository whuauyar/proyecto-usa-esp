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
