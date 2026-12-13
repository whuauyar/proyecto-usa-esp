import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'logos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'auth.login': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'admin.companies.index': { paramsTuple?: []; params?: {} }
    'admin.companies.store': { paramsTuple?: []; params?: {} }
    'admin.companies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.logos.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.logos.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.index': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.index': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.store': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.show': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.companies.users.update': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.companies.users.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'company.company.show': { paramsTuple?: []; params?: {} }
    'company.document_texts.index': { paramsTuple?: []; params?: {} }
    'company.document_texts.update': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'logos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'admin.companies.index': { paramsTuple?: []; params?: {} }
    'admin.companies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.index': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.index': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.show': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'company.company.show': { paramsTuple?: []; params?: {} }
    'company.document_texts.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'logos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'admin.companies.index': { paramsTuple?: []; params?: {} }
    'admin.companies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.index': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.index': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.show': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'company.company.show': { paramsTuple?: []; params?: {} }
    'company.document_texts.index': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'auth.login': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'admin.companies.store': { paramsTuple?: []; params?: {} }
    'admin.logos.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.store': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
  }
  PUT: {
    'admin.companies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.update': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'company.document_texts.update': { paramsTuple?: []; params?: {} }
  }
  PATCH: {
    'admin.companies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.update': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
  }
  DELETE: {
    'admin.companies.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.logos.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}