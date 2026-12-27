import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'logos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'job_photos.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'document_photos.file': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'size': ParamValue} }
    'public.public.company': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.photos': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.contact': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.rate': { paramsTuple: [ParamValue,ParamValue]; params: {'slug': ParamValue,'jobId': ParamValue} }
    'public.public.photo_file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'public.hero.file': { paramsTuple: [ParamValue,ParamValue]; params: {'slug': ParamValue,'slot': ParamValue} }
    'public.document_sends.public_pdf': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'auth.login': { paramsTuple?: []; params?: {} }
    'auth.forgot_password': { paramsTuple?: []; params?: {} }
    'auth.reset_password': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'account.update_profile': { paramsTuple?: []; params?: {} }
    'account.change_email': { paramsTuple?: []; params?: {} }
    'account.change_password': { paramsTuple?: []; params?: {} }
    'account.show_signature': { paramsTuple?: []; params?: {} }
    'account.save_signature': { paramsTuple?: []; params?: {} }
    'account.delete_signature': { paramsTuple?: []; params?: {} }
    'admin.companies.index': { paramsTuple?: []; params?: {} }
    'admin.companies.store': { paramsTuple?: []; params?: {} }
    'admin.companies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.logos.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.logos.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.photos': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.upload': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'slot': ParamValue} }
    'admin.hero.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'slot': ParamValue} }
    'admin.company_mail.company_mail.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_mail.company_mail.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_mail.company_mail.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_mail.company_mail.test': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.download': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.safety_copies': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.download_safety_copy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'name': ParamValue} }
    'admin.company_backup.company_backups.inspect': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.index': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.index': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.store': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.show': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.companies.users.update': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.companies.users.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.company_users.password': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.superadmins.index': { paramsTuple?: []; params?: {} }
    'admin.superadmins.store': { paramsTuple?: []; params?: {} }
    'admin.superadmins.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.superadmins.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.superadmins.password': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'company.company.show': { paramsTuple?: []; params?: {} }
    'company.document_texts.index': { paramsTuple?: []; params?: {} }
    'company.document_texts.update': { paramsTuple?: []; params?: {} }
    'company.summary.show': { paramsTuple?: []; params?: {} }
    'company.company.update_settings': { paramsTuple?: []; params?: {} }
    'company.company_mail.show': { paramsTuple?: []; params?: {} }
    'company.company_mail.update': { paramsTuple?: []; params?: {} }
    'company.company_mail.destroy': { paramsTuple?: []; params?: {} }
    'company.company_mail.test': { paramsTuple?: []; params?: {} }
    'company.company_backups.download': { paramsTuple?: []; params?: {} }
    'company.hero.show': { paramsTuple?: []; params?: {} }
    'company.hero.photos': { paramsTuple?: []; params?: {} }
    'company.hero.update': { paramsTuple?: []; params?: {} }
    'company.hero.upload': { paramsTuple: [ParamValue]; params: {'slot': ParamValue} }
    'company.hero.destroy': { paramsTuple: [ParamValue]; params: {'slot': ParamValue} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.store': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.index': { paramsTuple?: []; params?: {} }
    'jobs.store': { paramsTuple?: []; params?: {} }
    'jobs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.store_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.update_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'jobs.destroy_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'jobs.replace_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'jobs.reorder_photos': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.destroy_photos': { paramsTuple?: []; params?: {} }
    'estimates.defaults': { paramsTuple?: []; params?: {} }
    'estimates.export_many': { paramsTuple?: []; params?: {} }
    'estimates.invoice_batch': { paramsTuple?: []; params?: {} }
    'estimates.mark_sent': { paramsTuple?: []; params?: {} }
    'document_sends.setup': { paramsTuple?: []; params?: {} }
    'document_sends.email': { paramsTuple?: []; params?: {} }
    'document_sends.whatsapp': { paramsTuple?: []; params?: {} }
    'document_sends.index': { paramsTuple?: []; params?: {} }
    'document_sends.revoke_link': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.index': { paramsTuple?: []; params?: {} }
    'estimates.store': { paramsTuple?: []; params?: {} }
    'estimates.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.generate_invoice': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.xlsx': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.copy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.void': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.from_estimate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.clause_defaults': { paramsTuple?: []; params?: {} }
    'contracts.export_many': { paramsTuple?: []; params?: {} }
    'contracts.index': { paramsTuple?: []; params?: {} }
    'contracts.store': { paramsTuple?: []; params?: {} }
    'contracts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.void': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.copy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.convert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.sign': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.unsign': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'role': ParamValue} }
    'contracts.store_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.destroy_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'contracts.update_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'receipts.export_many': { paramsTuple?: []; params?: {} }
    'receipts.index': { paramsTuple?: []; params?: {} }
    'receipts.store': { paramsTuple?: []; params?: {} }
    'receipts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.copy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.void': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.sign': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.unsign': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'role': ParamValue} }
    'receipts.store_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.destroy_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'receipts.update_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'receipts.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimate_template.show': { paramsTuple?: []; params?: {} }
    'estimate_template.upload': { paramsTuple?: []; params?: {} }
    'estimate_template.destroy': { paramsTuple?: []; params?: {} }
    'estimate_template.download': { paramsTuple?: []; params?: {} }
    'invoices.index': { paramsTuple?: []; params?: {} }
    'invoices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.index': { paramsTuple?: []; params?: {} }
    'contacts.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'portfolio.categories': { paramsTuple?: []; params?: {} }
    'portfolio.store_category': { paramsTuple?: []; params?: {} }
    'portfolio.reorder': { paramsTuple?: []; params?: {} }
    'portfolio.update_category': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'portfolio.destroy_category': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'portfolio.photos': { paramsTuple?: []; params?: {} }
    'portfolio.bulk': { paramsTuple?: []; params?: {} }
    'portfolio.store_photo': { paramsTuple?: []; params?: {} }
    'portfolio.update_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'ratings.index': { paramsTuple?: []; params?: {} }
    'ratings.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'ratings.hide': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'ratings.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'translate.translate': { paramsTuple?: []; params?: {} }
    'dev_mails.index': { paramsTuple?: []; params?: {} }
    'dev_mails.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'logos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'job_photos.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'document_photos.file': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'size': ParamValue} }
    'public.public.company': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.photos': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.photo_file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'public.hero.file': { paramsTuple: [ParamValue,ParamValue]; params: {'slug': ParamValue,'slot': ParamValue} }
    'public.document_sends.public_pdf': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'account.show_signature': { paramsTuple?: []; params?: {} }
    'admin.companies.index': { paramsTuple?: []; params?: {} }
    'admin.companies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.photos': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_mail.company_mail.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.download': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.safety_copies': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.download_safety_copy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'name': ParamValue} }
    'admin.admin_document_texts.index': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.index': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.show': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.superadmins.index': { paramsTuple?: []; params?: {} }
    'company.company.show': { paramsTuple?: []; params?: {} }
    'company.document_texts.index': { paramsTuple?: []; params?: {} }
    'company.summary.show': { paramsTuple?: []; params?: {} }
    'company.company_mail.show': { paramsTuple?: []; params?: {} }
    'company.company_backups.download': { paramsTuple?: []; params?: {} }
    'company.hero.show': { paramsTuple?: []; params?: {} }
    'company.hero.photos': { paramsTuple?: []; params?: {} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.index': { paramsTuple?: []; params?: {} }
    'jobs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.defaults': { paramsTuple?: []; params?: {} }
    'document_sends.index': { paramsTuple?: []; params?: {} }
    'estimates.index': { paramsTuple?: []; params?: {} }
    'estimates.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.xlsx': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.clause_defaults': { paramsTuple?: []; params?: {} }
    'contracts.index': { paramsTuple?: []; params?: {} }
    'contracts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.index': { paramsTuple?: []; params?: {} }
    'receipts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimate_template.show': { paramsTuple?: []; params?: {} }
    'estimate_template.download': { paramsTuple?: []; params?: {} }
    'invoices.index': { paramsTuple?: []; params?: {} }
    'invoices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.index': { paramsTuple?: []; params?: {} }
    'portfolio.categories': { paramsTuple?: []; params?: {} }
    'portfolio.photos': { paramsTuple?: []; params?: {} }
    'ratings.index': { paramsTuple?: []; params?: {} }
    'dev_mails.index': { paramsTuple?: []; params?: {} }
    'dev_mails.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  HEAD: {
    'logos.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'job_photos.file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'document_photos.file': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'size': ParamValue} }
    'public.public.company': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.photos': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.photo_file': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'public.hero.file': { paramsTuple: [ParamValue,ParamValue]; params: {'slug': ParamValue,'slot': ParamValue} }
    'public.document_sends.public_pdf': { paramsTuple: [ParamValue]; params: {'token': ParamValue} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'account.show_signature': { paramsTuple?: []; params?: {} }
    'admin.companies.index': { paramsTuple?: []; params?: {} }
    'admin.companies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.photos': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_mail.company_mail.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.download': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.safety_copies': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.download_safety_copy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'name': ParamValue} }
    'admin.admin_document_texts.index': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.index': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.companies.users.show': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.superadmins.index': { paramsTuple?: []; params?: {} }
    'company.company.show': { paramsTuple?: []; params?: {} }
    'company.document_texts.index': { paramsTuple?: []; params?: {} }
    'company.summary.show': { paramsTuple?: []; params?: {} }
    'company.company_mail.show': { paramsTuple?: []; params?: {} }
    'company.company_backups.download': { paramsTuple?: []; params?: {} }
    'company.hero.show': { paramsTuple?: []; params?: {} }
    'company.hero.photos': { paramsTuple?: []; params?: {} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.index': { paramsTuple?: []; params?: {} }
    'jobs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.defaults': { paramsTuple?: []; params?: {} }
    'document_sends.index': { paramsTuple?: []; params?: {} }
    'estimates.index': { paramsTuple?: []; params?: {} }
    'estimates.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.xlsx': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.clause_defaults': { paramsTuple?: []; params?: {} }
    'contracts.index': { paramsTuple?: []; params?: {} }
    'contracts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.index': { paramsTuple?: []; params?: {} }
    'receipts.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimate_template.show': { paramsTuple?: []; params?: {} }
    'estimate_template.download': { paramsTuple?: []; params?: {} }
    'invoices.index': { paramsTuple?: []; params?: {} }
    'invoices.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.index': { paramsTuple?: []; params?: {} }
    'portfolio.categories': { paramsTuple?: []; params?: {} }
    'portfolio.photos': { paramsTuple?: []; params?: {} }
    'ratings.index': { paramsTuple?: []; params?: {} }
    'dev_mails.index': { paramsTuple?: []; params?: {} }
    'dev_mails.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  POST: {
    'public.public.contact': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'public.public.rate': { paramsTuple: [ParamValue,ParamValue]; params: {'slug': ParamValue,'jobId': ParamValue} }
    'auth.login': { paramsTuple?: []; params?: {} }
    'auth.forgot_password': { paramsTuple?: []; params?: {} }
    'auth.reset_password': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'admin.companies.store': { paramsTuple?: []; params?: {} }
    'admin.logos.store': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.upload': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'slot': ParamValue} }
    'admin.company_mail.company_mail.test': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.inspect': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_backup.company_backups.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.store': { paramsTuple: [ParamValue]; params: {'companyId': ParamValue} }
    'admin.company_users.password': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.superadmins.store': { paramsTuple?: []; params?: {} }
    'admin.superadmins.password': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'company.company_mail.test': { paramsTuple?: []; params?: {} }
    'company.hero.upload': { paramsTuple: [ParamValue]; params: {'slot': ParamValue} }
    'customers.store': { paramsTuple?: []; params?: {} }
    'jobs.store': { paramsTuple?: []; params?: {} }
    'jobs.store_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.replace_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'jobs.reorder_photos': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.destroy_photos': { paramsTuple?: []; params?: {} }
    'estimates.export_many': { paramsTuple?: []; params?: {} }
    'estimates.invoice_batch': { paramsTuple?: []; params?: {} }
    'estimates.mark_sent': { paramsTuple?: []; params?: {} }
    'document_sends.setup': { paramsTuple?: []; params?: {} }
    'document_sends.email': { paramsTuple?: []; params?: {} }
    'document_sends.whatsapp': { paramsTuple?: []; params?: {} }
    'document_sends.revoke_link': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.store': { paramsTuple?: []; params?: {} }
    'estimates.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.generate_invoice': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.copy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.void': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.from_estimate': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.export_many': { paramsTuple?: []; params?: {} }
    'contracts.store': { paramsTuple?: []; params?: {} }
    'contracts.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.void': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.copy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.convert': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.sign': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.store_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.export_many': { paramsTuple?: []; params?: {} }
    'receipts.store': { paramsTuple?: []; params?: {} }
    'receipts.copy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.void': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.sign': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.store_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimate_template.upload': { paramsTuple?: []; params?: {} }
    'invoices.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contacts.status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'portfolio.store_category': { paramsTuple?: []; params?: {} }
    'portfolio.reorder': { paramsTuple?: []; params?: {} }
    'portfolio.bulk': { paramsTuple?: []; params?: {} }
    'portfolio.store_photo': { paramsTuple?: []; params?: {} }
    'ratings.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'ratings.hide': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'translate.translate': { paramsTuple?: []; params?: {} }
  }
  PATCH: {
    'account.update_profile': { paramsTuple?: []; params?: {} }
    'account.change_email': { paramsTuple?: []; params?: {} }
    'account.change_password': { paramsTuple?: []; params?: {} }
    'admin.companies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.update': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.superadmins.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'company.company.update_settings': { paramsTuple?: []; params?: {} }
    'company.hero.update': { paramsTuple?: []; params?: {} }
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.update_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'estimates.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.update_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'receipts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.update_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'invoices.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'portfolio.update_category': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'portfolio.update_photo': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PUT: {
    'account.save_signature': { paramsTuple?: []; params?: {} }
    'admin.companies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.company_mail.company_mail.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.admin_document_texts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.update': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.superadmins.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'company.document_texts.update': { paramsTuple?: []; params?: {} }
    'company.company_mail.update': { paramsTuple?: []; params?: {} }
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'estimates.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invoices.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'account.delete_signature': { paramsTuple?: []; params?: {} }
    'admin.companies.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.logos.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.hero.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'slot': ParamValue} }
    'admin.company_mail.company_mail.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'admin.companies.users.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'companyId': ParamValue,'id': ParamValue} }
    'admin.superadmins.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'company.company_mail.destroy': { paramsTuple?: []; params?: {} }
    'company.hero.destroy': { paramsTuple: [ParamValue]; params: {'slot': ParamValue} }
    'customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'jobs.destroy_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'estimates.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'contracts.unsign': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'role': ParamValue} }
    'contracts.destroy_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'receipts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'receipts.unsign': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'role': ParamValue} }
    'receipts.destroy_photo': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'photoId': ParamValue} }
    'estimate_template.destroy': { paramsTuple?: []; params?: {} }
    'invoices.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'portfolio.destroy_category': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'ratings.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}