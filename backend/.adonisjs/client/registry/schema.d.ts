/* eslint-disable prettier/prettier */
/// <reference path="../manifest.d.ts" />

import type { ExtractBody, ExtractErrorResponse, ExtractQuery, ExtractQueryForGet, ExtractRawResponse, ExtractResponse, Method, PathWithRegistry, PatternsByMethod, RouteWithRegistry } from '@tuyau/core/types'
import type { InferInput, SimpleError } from '@vinejs/vine/types'
import type { routes } from './index.ts'

export type ParamValue = string | number | bigint | boolean

export interface Registry {
  'logos.show': {
    methods: ["GET","HEAD"]
    pattern: '/companies/:id/logo'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['show']>>>
    }
  }
  'job_photos.file': {
    methods: ["GET","HEAD"]
    pattern: '/job-photos/:id/file'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['photoFile']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['photoFile']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['photoFile']>>>
    }
  }
  'document_photos.file': {
    methods: ["GET","HEAD"]
    pattern: '/document-photos/:id/:size'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; size: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_photos_controller').default['file']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_photos_controller').default['file']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_photos_controller').default['file']>>>
    }
  }
  'public.public.company': {
    methods: ["GET","HEAD"]
    pattern: '/public/companies/:slug'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { slug: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/public_controller').default['company']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/public_controller').default['company']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/public_controller').default['company']>>>
    }
  }
  'public.public.photos': {
    methods: ["GET","HEAD"]
    pattern: '/public/companies/:slug/photos'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { slug: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/public_controller').default['photos']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/public_controller').default['photos']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/public_controller').default['photos']>>>
    }
  }
  'public.public.contact': {
    methods: ["POST"]
    pattern: '/public/companies/:slug/contact'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/public').publicContactValidator)>>
      paramsTuple: [ParamValue]
      params: { slug: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/public').publicContactValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/public_controller').default['contact']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/public_controller').default['contact']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/public_controller').default['contact']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'public.public.rate': {
    methods: ["POST"]
    pattern: '/public/companies/:slug/jobs/:jobId/ratings'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').publicRatingValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { slug: ParamValue; jobId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').publicRatingValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/public_controller').default['rate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/public_controller').default['rate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/public_controller').default['rate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'public.public.photo_file': {
    methods: ["GET","HEAD"]
    pattern: '/public/photos/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/public_controller').default['photoFile']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/public_controller').default['photoFile']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/public_controller').default['photoFile']>>>
    }
  }
  'public.hero.file': {
    methods: ["GET","HEAD"]
    pattern: '/public/companies/:slug/hero/:slot'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { slug: ParamValue; slot: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['file']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['file']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['file']>>>
    }
  }
  'public.document_sends.public_pdf': {
    methods: ["GET","HEAD"]
    pattern: '/public/documents/:token'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { token: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['publicPdf']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['publicPdf']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['publicPdf']>>>
    }
  }
  'auth.login': {
    methods: ["POST"]
    pattern: '/auth/login'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/auth').loginValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/auth').loginValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['login']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['login']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['login']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.forgot_password': {
    methods: ["POST"]
    pattern: '/auth/forgot-password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').forgotPasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').forgotPasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['forgotPassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.reset_password': {
    methods: ["POST"]
    pattern: '/auth/reset-password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').resetPasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').resetPasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['resetPassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'auth.logout': {
    methods: ["POST"]
    pattern: '/auth/logout'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['logout']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['logout']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['logout']>>>
    }
  }
  'auth.me': {
    methods: ["GET","HEAD"]
    pattern: '/auth/me'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['me']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['me']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/auth_controller').default['me']>>>
    }
  }
  'account.update_profile': {
    methods: ["PATCH"]
    pattern: '/account/profile'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').updateProfileValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').updateProfileValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/account_controller').default['updateProfile']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/account_controller').default['updateProfile']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/account_controller').default['updateProfile']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'account.change_email': {
    methods: ["PATCH"]
    pattern: '/account/email'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').changeEmailValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').changeEmailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/account_controller').default['changeEmail']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/account_controller').default['changeEmail']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/account_controller').default['changeEmail']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'account.change_password': {
    methods: ["PATCH"]
    pattern: '/account/password'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/account').changePasswordValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/account').changePasswordValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/account_controller').default['changePassword']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/account_controller').default['changePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/account_controller').default['changePassword']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'account.show_signature': {
    methods: ["GET","HEAD"]
    pattern: '/account/signature'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/account_controller').default['showSignature']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/account_controller').default['showSignature']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/account_controller').default['showSignature']>>>
    }
  }
  'account.save_signature': {
    methods: ["PUT"]
    pattern: '/account/signature'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/signed_document').saveSignatureValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/signed_document').saveSignatureValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/account_controller').default['saveSignature']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/account_controller').default['saveSignature']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/account_controller').default['saveSignature']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'account.delete_signature': {
    methods: ["DELETE"]
    pattern: '/account/signature'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/account_controller').default['deleteSignature']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/account_controller').default['deleteSignature']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/account_controller').default['deleteSignature']>>>
    }
  }
  'admin.companies.index': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['index']>>>
    }
  }
  'admin.companies.store': {
    methods: ["POST"]
    pattern: '/admin/companies'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/company').createCompanyValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/company').createCompanyValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'admin.companies.show': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['show']>>>
    }
  }
  'admin.companies.update': {
    methods: ["PUT","PATCH"]
    pattern: '/admin/companies/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/company').updateCompanyValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/company').updateCompanyValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'admin.companies.destroy': {
    methods: ["DELETE"]
    pattern: '/admin/companies/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/companies_controller').default['destroy']>>>
    }
  }
  'admin.logos.store': {
    methods: ["POST"]
    pattern: '/admin/companies/:id/logo'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/logo').logoValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/logo').logoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'admin.logos.destroy': {
    methods: ["DELETE"]
    pattern: '/admin/companies/:id/logo'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/logos_controller').default['destroy']>>>
    }
  }
  'admin.hero.show': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies/:id/hero'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['show']>>>
    }
  }
  'admin.hero.photos': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies/:id/hero/photos'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['photos']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['photos']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['photos']>>>
    }
  }
  'admin.hero.update': {
    methods: ["PATCH"]
    pattern: '/admin/companies/:id/hero'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/hero').heroSettingsValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/hero').heroSettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'admin.hero.upload': {
    methods: ["POST"]
    pattern: '/admin/companies/:id/hero/:slot'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; slot: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['upload']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['upload']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['upload']>>>
    }
  }
  'admin.hero.destroy': {
    methods: ["DELETE"]
    pattern: '/admin/companies/:id/hero/:slot'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; slot: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['destroy']>>>
    }
  }
  'admin.company_mail.company_mail.show': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies/:id/mail'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['show']>>>
    }
  }
  'admin.company_mail.company_mail.update': {
    methods: ["PUT"]
    pattern: '/admin/companies/:id/mail'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/company_mail').companyMailValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/company_mail').companyMailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'admin.company_mail.company_mail.destroy': {
    methods: ["DELETE"]
    pattern: '/admin/companies/:id/mail'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['destroy']>>>
    }
  }
  'admin.company_mail.company_mail.test': {
    methods: ["POST"]
    pattern: '/admin/companies/:id/mail/test'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['test']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['test']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['test']>>>
    }
  }
  'admin.admin_document_texts.index': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies/:id/document-texts'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_document_texts_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_document_texts_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_document_texts_controller').default['index']>>>
    }
  }
  'admin.admin_document_texts.update': {
    methods: ["PUT"]
    pattern: '/admin/companies/:id/document-texts'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/document_text').updateDocumentTextsValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/document_text').updateDocumentTextsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_document_texts_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_document_texts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_document_texts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'admin.companies.users.index': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies/:companyId/users'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { companyId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['index']>>>
    }
  }
  'admin.companies.users.store': {
    methods: ["POST"]
    pattern: '/admin/companies/:companyId/users'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { companyId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['store']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['store']>>>
    }
  }
  'admin.companies.users.show': {
    methods: ["GET","HEAD"]
    pattern: '/admin/companies/:companyId/users/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { companyId: ParamValue; id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['show']>>>
    }
  }
  'admin.companies.users.update': {
    methods: ["PUT","PATCH"]
    pattern: '/admin/companies/:companyId/users/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { companyId: ParamValue; id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['update']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['update']>>>
    }
  }
  'admin.companies.users.destroy': {
    methods: ["DELETE"]
    pattern: '/admin/companies/:companyId/users/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { companyId: ParamValue; id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['destroy']>>>
    }
  }
  'admin.company_users.password': {
    methods: ["POST"]
    pattern: '/admin/companies/:companyId/users/:id/password'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { companyId: ParamValue; id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['password']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['password']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/company_users_controller').default['password']>>>
    }
  }
  'admin.superadmins.index': {
    methods: ["GET","HEAD"]
    pattern: '/admin/superadmins'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['index']>>>
    }
  }
  'admin.superadmins.store': {
    methods: ["POST"]
    pattern: '/admin/superadmins'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['store']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['store']>>>
    }
  }
  'admin.superadmins.update': {
    methods: ["PUT","PATCH"]
    pattern: '/admin/superadmins/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['update']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['update']>>>
    }
  }
  'admin.superadmins.destroy': {
    methods: ["DELETE"]
    pattern: '/admin/superadmins/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['destroy']>>>
    }
  }
  'admin.superadmins.password': {
    methods: ["POST"]
    pattern: '/admin/superadmins/:id/password'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['password']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['password']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/superadmins_controller').default['password']>>>
    }
  }
  'admin.email_delivery.show': {
    methods: ["GET","HEAD"]
    pattern: '/admin/email-delivery'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/email_delivery_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/email_delivery_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/email_delivery_controller').default['show']>>>
    }
  }
  'admin.email_delivery.test': {
    methods: ["POST"]
    pattern: '/admin/email-delivery/test'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/email_delivery_controller').default['test']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/email_delivery_controller').default['test']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/email_delivery_controller').default['test']>>>
    }
  }
  'admin.database_backups.show': {
    methods: ["GET","HEAD"]
    pattern: '/admin/database'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['show']>>>
    }
  }
  'admin.database_backups.download': {
    methods: ["GET","HEAD"]
    pattern: '/admin/database/backup'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['download']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['download']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['download']>>>
    }
  }
  'admin.database_backups.download_safety_copy': {
    methods: ["GET","HEAD"]
    pattern: '/admin/database/safety-copies/:name'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { name: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['downloadSafetyCopy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['downloadSafetyCopy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['downloadSafetyCopy']>>>
    }
  }
  'admin.database_backups.inspect': {
    methods: ["POST"]
    pattern: '/admin/database/inspect'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['inspect']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['inspect']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['inspect']>>>
    }
  }
  'admin.database_backups.restore': {
    methods: ["POST"]
    pattern: '/admin/database/restore'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['restore']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['restore']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/admin/database_backups_controller').default['restore']>>>
    }
  }
  'company.company.show': {
    methods: ["GET","HEAD"]
    pattern: '/company'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_controller').default['show']>>>
    }
  }
  'company.document_texts.index': {
    methods: ["GET","HEAD"]
    pattern: '/company/document-texts'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_texts_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_texts_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_texts_controller').default['index']>>>
    }
  }
  'company.document_texts.update': {
    methods: ["PUT"]
    pattern: '/company/document-texts'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/document_text').updateDocumentTextsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/document_text').updateDocumentTextsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_texts_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_texts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_texts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'company.summary.show': {
    methods: ["GET","HEAD"]
    pattern: '/company/summary'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/summary_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/summary_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/summary_controller').default['show']>>>
    }
  }
  'company.company.update_settings': {
    methods: ["PATCH"]
    pattern: '/company/settings'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/public').companySettingsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/public').companySettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_controller').default['updateSettings']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_controller').default['updateSettings']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_controller').default['updateSettings']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'company.company_mail.show': {
    methods: ["GET","HEAD"]
    pattern: '/company/mail'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['show']>>>
    }
  }
  'company.company_mail.update': {
    methods: ["PUT"]
    pattern: '/company/mail'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/company_mail').companyMailValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/company_mail').companyMailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'company.company_mail.destroy': {
    methods: ["DELETE"]
    pattern: '/company/mail'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['destroy']>>>
    }
  }
  'company.company_mail.test': {
    methods: ["POST"]
    pattern: '/company/mail/test'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['test']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['test']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/company_mail_controller').default['test']>>>
    }
  }
  'company.hero.show': {
    methods: ["GET","HEAD"]
    pattern: '/company/hero'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['show']>>>
    }
  }
  'company.hero.photos': {
    methods: ["GET","HEAD"]
    pattern: '/company/hero/photos'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['photos']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['photos']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['photos']>>>
    }
  }
  'company.hero.update': {
    methods: ["PATCH"]
    pattern: '/company/hero'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/hero').heroSettingsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/hero').heroSettingsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'company.hero.upload': {
    methods: ["POST"]
    pattern: '/company/hero/:slot'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { slot: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['upload']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['upload']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['upload']>>>
    }
  }
  'company.hero.destroy': {
    methods: ["DELETE"]
    pattern: '/company/hero/:slot'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { slot: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/hero_controller').default['destroy']>>>
    }
  }
  'customers.index': {
    methods: ["GET","HEAD"]
    pattern: '/customers'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['index']>>>
    }
  }
  'customers.store': {
    methods: ["POST"]
    pattern: '/customers'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').createCustomerValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/business').createCustomerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'customers.show': {
    methods: ["GET","HEAD"]
    pattern: '/customers/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['show']>>>
    }
  }
  'customers.update': {
    methods: ["PUT","PATCH"]
    pattern: '/customers/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').updateCustomerValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').updateCustomerValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'customers.destroy': {
    methods: ["DELETE"]
    pattern: '/customers/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/customers_controller').default['destroy']>>>
    }
  }
  'jobs.index': {
    methods: ["GET","HEAD"]
    pattern: '/jobs'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['index']>>>
    }
  }
  'jobs.store': {
    methods: ["POST"]
    pattern: '/jobs'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').createJobValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/business').createJobValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.show': {
    methods: ["GET","HEAD"]
    pattern: '/jobs/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['show']>>>
    }
  }
  'jobs.update': {
    methods: ["PUT","PATCH"]
    pattern: '/jobs/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').updateJobValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').updateJobValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.destroy': {
    methods: ["DELETE"]
    pattern: '/jobs/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroy']>>>
    }
  }
  'jobs.store_photo': {
    methods: ["POST"]
    pattern: '/jobs/:id/photos'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').jobPhotoValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').jobPhotoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['storePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.update_photo': {
    methods: ["PATCH"]
    pattern: '/jobs/:id/photos/:photoId'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').updateJobPhotoValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; photoId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').updateJobPhotoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['updatePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.destroy_photo': {
    methods: ["DELETE"]
    pattern: '/jobs/:id/photos/:photoId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; photoId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroyPhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroyPhoto']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroyPhoto']>>>
    }
  }
  'jobs.replace_photo': {
    methods: ["POST"]
    pattern: '/jobs/:id/photos/:photoId/replace'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').replacePhotoValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; photoId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').replacePhotoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['replacePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['replacePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['replacePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.reorder_photos': {
    methods: ["POST"]
    pattern: '/jobs/:id/photos/reorder'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').reorderPhotosValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').reorderPhotosValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['reorderPhotos']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['reorderPhotos']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['reorderPhotos']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'jobs.destroy_photos': {
    methods: ["POST"]
    pattern: '/photos/delete'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').deletePhotosValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/business').deletePhotosValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroyPhotos']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroyPhotos']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/jobs_controller').default['destroyPhotos']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.defaults': {
    methods: ["GET","HEAD"]
    pattern: '/estimates/defaults'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['defaults']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['defaults']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['defaults']>>>
    }
  }
  'estimates.export_many': {
    methods: ["POST"]
    pattern: '/estimates/export'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').exportEstimatesValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/business').exportEstimatesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['exportMany']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['exportMany']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['exportMany']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.invoice_batch': {
    methods: ["POST"]
    pattern: '/estimates/invoice-batch'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/document_send').invoiceBatchValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/document_send').invoiceBatchValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['invoiceBatch']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['invoiceBatch']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['invoiceBatch']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.mark_sent': {
    methods: ["POST"]
    pattern: '/estimates/mark-sent'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/document_send').estimateIdsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/document_send').estimateIdsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['markSent']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['markSent']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['markSent']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'document_sends.setup': {
    methods: ["POST"]
    pattern: '/document-sends/setup'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/document_send').sendSetupValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/document_send').sendSetupValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['setup']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['setup']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['setup']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'document_sends.email': {
    methods: ["POST"]
    pattern: '/document-sends/email'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/document_send').sendEmailValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/document_send').sendEmailValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['email']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['email']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['email']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'document_sends.whatsapp': {
    methods: ["POST"]
    pattern: '/document-sends/whatsapp'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/document_send').sendWhatsAppValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/document_send').sendWhatsAppValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['whatsapp']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['whatsapp']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['whatsapp']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'document_sends.index': {
    methods: ["GET","HEAD"]
    pattern: '/document-sends'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: ExtractQueryForGet<InferInput<(typeof import('#validators/document_send').sendHistoryValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['index']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'document_sends.revoke_link': {
    methods: ["POST"]
    pattern: '/document-links/:id/revoke'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['revokeLink']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['revokeLink']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/document_sends_controller').default['revokeLink']>>>
    }
  }
  'estimates.index': {
    methods: ["GET","HEAD"]
    pattern: '/estimates'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['index']>>>
    }
  }
  'estimates.store': {
    methods: ["POST"]
    pattern: '/estimates'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').createEstimateValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/business').createEstimateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.show': {
    methods: ["GET","HEAD"]
    pattern: '/estimates/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['show']>>>
    }
  }
  'estimates.update': {
    methods: ["PUT","PATCH"]
    pattern: '/estimates/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').updateEstimateValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').updateEstimateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.destroy': {
    methods: ["DELETE"]
    pattern: '/estimates/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['destroy']>>>
    }
  }
  'estimates.status': {
    methods: ["POST"]
    pattern: '/estimates/:id/status'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').estimateStatusValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').estimateStatusValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['status']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.generate_invoice': {
    methods: ["POST"]
    pattern: '/estimates/:id/invoice'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').generateInvoiceValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').generateInvoiceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['generateInvoice']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['generateInvoice']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['generateInvoice']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.pdf': {
    methods: ["GET","HEAD"]
    pattern: '/estimates/:id/pdf'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['pdf']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['pdf']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['pdf']>>>
    }
  }
  'estimates.xlsx': {
    methods: ["GET","HEAD"]
    pattern: '/estimates/:id/xlsx'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['xlsx']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['xlsx']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['xlsx']>>>
    }
  }
  'estimates.copy': {
    methods: ["POST"]
    pattern: '/estimates/:id/copy'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').copyEstimateValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').copyEstimateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['copy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['copy']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['copy']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'estimates.void': {
    methods: ["POST"]
    pattern: '/estimates/:id/void'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').voidEstimateValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').voidEstimateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['void']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['void']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimates_controller').default['void']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.from_estimate': {
    methods: ["POST"]
    pattern: '/estimates/:id/contract'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').fromEstimateValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').fromEstimateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['fromEstimate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['fromEstimate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['fromEstimate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.clause_defaults': {
    methods: ["GET","HEAD"]
    pattern: '/contracts/clauses-defaults'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['clauseDefaults']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['clauseDefaults']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['clauseDefaults']>>>
    }
  }
  'contracts.export_many': {
    methods: ["POST"]
    pattern: '/contracts/export'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').exportContractsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').exportContractsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['exportMany']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['exportMany']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['exportMany']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.index': {
    methods: ["GET","HEAD"]
    pattern: '/contracts'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['index']>>>
    }
  }
  'contracts.store': {
    methods: ["POST"]
    pattern: '/contracts'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').createContractValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').createContractValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.show': {
    methods: ["GET","HEAD"]
    pattern: '/contracts/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['show']>>>
    }
  }
  'contracts.update': {
    methods: ["PUT","PATCH"]
    pattern: '/contracts/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').updateContractValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').updateContractValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.destroy': {
    methods: ["DELETE"]
    pattern: '/contracts/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['destroy']>>>
    }
  }
  'contracts.status': {
    methods: ["POST"]
    pattern: '/contracts/:id/status'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').contractStatusValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').contractStatusValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['status']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.void': {
    methods: ["POST"]
    pattern: '/contracts/:id/void'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').voidContractValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').voidContractValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['void']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['void']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['void']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.copy': {
    methods: ["POST"]
    pattern: '/contracts/:id/copy'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').copyContractValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').copyContractValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['copy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['copy']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['copy']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.convert': {
    methods: ["POST"]
    pattern: '/contracts/:id/convert'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/contract').convertContractValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/contract').convertContractValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['convert']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['convert']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['convert']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.pdf': {
    methods: ["GET","HEAD"]
    pattern: '/contracts/:id/pdf'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['pdf']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['pdf']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['pdf']>>>
    }
  }
  'contracts.sign': {
    methods: ["POST"]
    pattern: '/contracts/:id/signatures'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/signed_document').signDocumentValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/signed_document').signDocumentValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['sign']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['sign']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['sign']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.unsign': {
    methods: ["DELETE"]
    pattern: '/contracts/:id/signatures/:role'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; role: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['unsign']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['unsign']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['unsign']>>>
    }
  }
  'contracts.store_photo': {
    methods: ["POST"]
    pattern: '/contracts/:id/photos'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/signed_document').documentPhotoValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/signed_document').documentPhotoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['storePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'contracts.destroy_photo': {
    methods: ["DELETE"]
    pattern: '/contracts/:id/photos/:photoId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; photoId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['destroyPhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['destroyPhoto']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['destroyPhoto']>>>
    }
  }
  'contracts.update_photo': {
    methods: ["PATCH"]
    pattern: '/contracts/:id/photos/:photoId'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/signed_document').documentPhotoCaptionValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; photoId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/signed_document').documentPhotoCaptionValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['updatePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contracts_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.export_many': {
    methods: ["POST"]
    pattern: '/receipts/export'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/receipt').exportReceiptsValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/receipt').exportReceiptsValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['exportMany']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['exportMany']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['exportMany']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.index': {
    methods: ["GET","HEAD"]
    pattern: '/receipts'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['index']>>>
    }
  }
  'receipts.store': {
    methods: ["POST"]
    pattern: '/receipts'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/receipt').createReceiptValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/receipt').createReceiptValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['store']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['store']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.show': {
    methods: ["GET","HEAD"]
    pattern: '/receipts/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['show']>>>
    }
  }
  'receipts.update': {
    methods: ["PUT","PATCH"]
    pattern: '/receipts/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/receipt').updateReceiptValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/receipt').updateReceiptValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.destroy': {
    methods: ["DELETE"]
    pattern: '/receipts/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['destroy']>>>
    }
  }
  'receipts.copy': {
    methods: ["POST"]
    pattern: '/receipts/:id/copy'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/receipt').copyReceiptValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/receipt').copyReceiptValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['copy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['copy']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['copy']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.void': {
    methods: ["POST"]
    pattern: '/receipts/:id/void'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/receipt').voidReceiptValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/receipt').voidReceiptValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['void']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['void']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['void']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.sign': {
    methods: ["POST"]
    pattern: '/receipts/:id/signatures'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/signed_document').signDocumentValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/signed_document').signDocumentValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['sign']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['sign']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['sign']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.unsign': {
    methods: ["DELETE"]
    pattern: '/receipts/:id/signatures/:role'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; role: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['unsign']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['unsign']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['unsign']>>>
    }
  }
  'receipts.store_photo': {
    methods: ["POST"]
    pattern: '/receipts/:id/photos'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/signed_document').documentPhotoValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/signed_document').documentPhotoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['storePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.destroy_photo': {
    methods: ["DELETE"]
    pattern: '/receipts/:id/photos/:photoId'
    types: {
      body: {}
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; photoId: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['destroyPhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['destroyPhoto']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['destroyPhoto']>>>
    }
  }
  'receipts.update_photo': {
    methods: ["PATCH"]
    pattern: '/receipts/:id/photos/:photoId'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/signed_document').documentPhotoCaptionValidator)>>
      paramsTuple: [ParamValue, ParamValue]
      params: { id: ParamValue; photoId: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/signed_document').documentPhotoCaptionValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['updatePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'receipts.pdf': {
    methods: ["GET","HEAD"]
    pattern: '/receipts/:id/pdf'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['pdf']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['pdf']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/receipts_controller').default['pdf']>>>
    }
  }
  'estimate_template.show': {
    methods: ["GET","HEAD"]
    pattern: '/templates/estimate'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['show']>>>
    }
  }
  'estimate_template.upload': {
    methods: ["POST"]
    pattern: '/templates/estimate'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['upload']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['upload']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['upload']>>>
    }
  }
  'estimate_template.destroy': {
    methods: ["DELETE"]
    pattern: '/templates/estimate'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['destroy']>>>
    }
  }
  'estimate_template.download': {
    methods: ["GET","HEAD"]
    pattern: '/templates/estimate/download'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['download']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['download']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/estimate_template_controller').default['download']>>>
    }
  }
  'invoices.index': {
    methods: ["GET","HEAD"]
    pattern: '/invoices'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['index']>>>
    }
  }
  'invoices.show': {
    methods: ["GET","HEAD"]
    pattern: '/invoices/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['show']>>>
    }
  }
  'invoices.update': {
    methods: ["PUT","PATCH"]
    pattern: '/invoices/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').updateInvoiceValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').updateInvoiceValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['update']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['update']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'invoices.destroy': {
    methods: ["DELETE"]
    pattern: '/invoices/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['destroy']>>>
    }
  }
  'invoices.status': {
    methods: ["POST"]
    pattern: '/invoices/:id/status'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/business').invoiceStatusValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/business').invoiceStatusValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['status']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'invoices.pdf': {
    methods: ["GET","HEAD"]
    pattern: '/invoices/:id/pdf'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['pdf']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['pdf']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/invoices_controller').default['pdf']>>>
    }
  }
  'contacts.index': {
    methods: ["GET","HEAD"]
    pattern: '/contacts'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contacts_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contacts_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contacts_controller').default['index']>>>
    }
  }
  'contacts.status': {
    methods: ["POST"]
    pattern: '/contacts/:id/status'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/public').contactStatusValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/public').contactStatusValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/contacts_controller').default['status']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/contacts_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/contacts_controller').default['status']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'portfolio.categories': {
    methods: ["GET","HEAD"]
    pattern: '/portfolio/categories'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['categories']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['categories']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['categories']>>>
    }
  }
  'portfolio.store_category': {
    methods: ["POST"]
    pattern: '/portfolio/categories'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').createCategoryValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').createCategoryValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['storeCategory']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['storeCategory']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['storeCategory']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'portfolio.reorder': {
    methods: ["POST"]
    pattern: '/portfolio/categories/reorder'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').reorderCategoriesValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').reorderCategoriesValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['reorder']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['reorder']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['reorder']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'portfolio.update_category': {
    methods: ["PATCH"]
    pattern: '/portfolio/categories/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').updateCategoryValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').updateCategoryValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['updateCategory']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['updateCategory']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['updateCategory']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'portfolio.destroy_category': {
    methods: ["DELETE"]
    pattern: '/portfolio/categories/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['destroyCategory']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['destroyCategory']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['destroyCategory']>>>
    }
  }
  'portfolio.photos': {
    methods: ["GET","HEAD"]
    pattern: '/portfolio/photos'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['photos']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['photos']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['photos']>>>
    }
  }
  'portfolio.bulk': {
    methods: ["POST"]
    pattern: '/portfolio/photos/bulk'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').bulkPhotosValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').bulkPhotosValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['bulk']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['bulk']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['bulk']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'portfolio.store_photo': {
    methods: ["POST"]
    pattern: '/portfolio/photos'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').portfolioPhotoValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').portfolioPhotoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['storePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['storePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'portfolio.update_photo': {
    methods: ["PATCH"]
    pattern: '/portfolio/photos/:id'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').updatePortfolioPhotoValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').updatePortfolioPhotoValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['updatePhoto']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/portfolio_controller').default['updatePhoto']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'ratings.index': {
    methods: ["GET","HEAD"]
    pattern: '/ratings'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['index']>>>
    }
  }
  'ratings.approve': {
    methods: ["POST"]
    pattern: '/ratings/:id/approve'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['approve']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['approve']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['approve']>>>
    }
  }
  'ratings.hide': {
    methods: ["POST"]
    pattern: '/ratings/:id/hide'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/portfolio').hideRatingValidator)>>
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: ExtractQuery<InferInput<(typeof import('#validators/portfolio').hideRatingValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['hide']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['hide']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['hide']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'ratings.destroy': {
    methods: ["DELETE"]
    pattern: '/ratings/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['destroy']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['destroy']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/ratings_controller').default['destroy']>>>
    }
  }
  'translate.translate': {
    methods: ["POST"]
    pattern: '/translate'
    types: {
      body: ExtractBody<InferInput<(typeof import('#validators/translate').translateValidator)>>
      paramsTuple: []
      params: {}
      query: ExtractQuery<InferInput<(typeof import('#validators/translate').translateValidator)>>
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/translate_controller').default['translate']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/translate_controller').default['translate']>>> | { status: 422; response: { errors: SimpleError[] } }
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/translate_controller').default['translate']>>> | { status: 422; response: { errors: SimpleError[] } }
    }
  }
  'dev_mails.index': {
    methods: ["GET","HEAD"]
    pattern: '/dev/mails'
    types: {
      body: {}
      paramsTuple: []
      params: {}
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/dev_mails_controller').default['index']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/dev_mails_controller').default['index']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/dev_mails_controller').default['index']>>>
    }
  }
  'dev_mails.show': {
    methods: ["GET","HEAD"]
    pattern: '/dev/mails/:id'
    types: {
      body: {}
      paramsTuple: [ParamValue]
      params: { id: ParamValue }
      query: {}
      response: ExtractResponse<Awaited<ReturnType<import('#controllers/dev_mails_controller').default['show']>>>
      errorResponse: ExtractErrorResponse<Awaited<ReturnType<import('#controllers/dev_mails_controller').default['show']>>>
      rawResponse: ExtractRawResponse<Awaited<ReturnType<import('#controllers/dev_mails_controller').default['show']>>>
    }
  }
}

export namespace Route {
  export type Request<Name extends keyof typeof routes> = RouteWithRegistry.Request<typeof routes, Name>
  export type Response<Name extends keyof typeof routes> = RouteWithRegistry.Response<typeof routes, Name>
  export type Params<Name extends keyof typeof routes> = RouteWithRegistry.Params<typeof routes, Name>
  export type Body<Name extends keyof typeof routes> = RouteWithRegistry.Body<typeof routes, Name>
  export type Query<Name extends keyof typeof routes> = RouteWithRegistry.Query<typeof routes, Name>
  export type Error<Name extends keyof typeof routes> = RouteWithRegistry.Error<typeof routes, Name>
}

export namespace Path {
  export type Request<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Request<typeof routes, M, P>
  export type Response<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Response<typeof routes, M, P>
  export type Params<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Params<typeof routes, M, P>
  export type Body<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Body<typeof routes, M, P>
  export type Query<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Query<typeof routes, M, P>
  export type Error<M extends Method, P extends PatternsByMethod<typeof routes, M>> =
    PathWithRegistry.Error<typeof routes, M, P>
}
