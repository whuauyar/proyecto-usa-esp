/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  logos: {
    show: typeof routes['logos.show']
  }
  auth: {
    login: typeof routes['auth.login']
    logout: typeof routes['auth.logout']
    me: typeof routes['auth.me']
  }
  admin: {
    companies: {
      index: typeof routes['admin.companies.index']
      store: typeof routes['admin.companies.store']
      show: typeof routes['admin.companies.show']
      update: typeof routes['admin.companies.update']
      destroy: typeof routes['admin.companies.destroy']
      users: {
        index: typeof routes['admin.companies.users.index']
        store: typeof routes['admin.companies.users.store']
        show: typeof routes['admin.companies.users.show']
        update: typeof routes['admin.companies.users.update']
        destroy: typeof routes['admin.companies.users.destroy']
      }
    }
    logos: {
      store: typeof routes['admin.logos.store']
      destroy: typeof routes['admin.logos.destroy']
    }
    adminDocumentTexts: {
      index: typeof routes['admin.admin_document_texts.index']
      update: typeof routes['admin.admin_document_texts.update']
    }
  }
  company: {
    company: {
      show: typeof routes['company.company.show']
    }
    documentTexts: {
      index: typeof routes['company.document_texts.index']
      update: typeof routes['company.document_texts.update']
    }
  }
}
