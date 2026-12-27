/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  logos: {
    show: typeof routes['logos.show']
  }
  jobPhotos: {
    file: typeof routes['job_photos.file']
  }
  documentPhotos: {
    file: typeof routes['document_photos.file']
  }
  public: {
    public: {
      company: typeof routes['public.public.company']
      photos: typeof routes['public.public.photos']
      contact: typeof routes['public.public.contact']
      rate: typeof routes['public.public.rate']
      photoFile: typeof routes['public.public.photo_file']
    }
    hero: {
      file: typeof routes['public.hero.file']
    }
    documentSends: {
      publicPdf: typeof routes['public.document_sends.public_pdf']
    }
  }
  auth: {
    login: typeof routes['auth.login']
    forgotPassword: typeof routes['auth.forgot_password']
    resetPassword: typeof routes['auth.reset_password']
    logout: typeof routes['auth.logout']
    me: typeof routes['auth.me']
  }
  account: {
    updateProfile: typeof routes['account.update_profile']
    changeEmail: typeof routes['account.change_email']
    changePassword: typeof routes['account.change_password']
    showSignature: typeof routes['account.show_signature']
    saveSignature: typeof routes['account.save_signature']
    deleteSignature: typeof routes['account.delete_signature']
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
    hero: {
      show: typeof routes['admin.hero.show']
      photos: typeof routes['admin.hero.photos']
      update: typeof routes['admin.hero.update']
      upload: typeof routes['admin.hero.upload']
      destroy: typeof routes['admin.hero.destroy']
    }
    companyMail: {
      companyMail: {
        show: typeof routes['admin.company_mail.company_mail.show']
        update: typeof routes['admin.company_mail.company_mail.update']
        destroy: typeof routes['admin.company_mail.company_mail.destroy']
        test: typeof routes['admin.company_mail.company_mail.test']
      }
    }
    companyBackup: {
      companyBackups: {
        download: typeof routes['admin.company_backup.company_backups.download']
        safetyCopies: typeof routes['admin.company_backup.company_backups.safety_copies']
        downloadSafetyCopy: typeof routes['admin.company_backup.company_backups.download_safety_copy']
        inspect: typeof routes['admin.company_backup.company_backups.inspect']
        restore: typeof routes['admin.company_backup.company_backups.restore']
      }
    }
    adminDocumentTexts: {
      index: typeof routes['admin.admin_document_texts.index']
      update: typeof routes['admin.admin_document_texts.update']
    }
    companyUsers: {
      password: typeof routes['admin.company_users.password']
    }
    superadmins: {
      index: typeof routes['admin.superadmins.index']
      store: typeof routes['admin.superadmins.store']
      update: typeof routes['admin.superadmins.update']
      destroy: typeof routes['admin.superadmins.destroy']
      password: typeof routes['admin.superadmins.password']
    }
  }
  company: {
    company: {
      show: typeof routes['company.company.show']
      updateSettings: typeof routes['company.company.update_settings']
    }
    documentTexts: {
      index: typeof routes['company.document_texts.index']
      update: typeof routes['company.document_texts.update']
    }
    summary: {
      show: typeof routes['company.summary.show']
    }
    companyMail: {
      show: typeof routes['company.company_mail.show']
      update: typeof routes['company.company_mail.update']
      destroy: typeof routes['company.company_mail.destroy']
      test: typeof routes['company.company_mail.test']
    }
    companyBackups: {
      download: typeof routes['company.company_backups.download']
    }
    hero: {
      show: typeof routes['company.hero.show']
      photos: typeof routes['company.hero.photos']
      update: typeof routes['company.hero.update']
      upload: typeof routes['company.hero.upload']
      destroy: typeof routes['company.hero.destroy']
    }
  }
  customers: {
    index: typeof routes['customers.index']
    store: typeof routes['customers.store']
    show: typeof routes['customers.show']
    update: typeof routes['customers.update']
    destroy: typeof routes['customers.destroy']
  }
  jobs: {
    index: typeof routes['jobs.index']
    store: typeof routes['jobs.store']
    show: typeof routes['jobs.show']
    update: typeof routes['jobs.update']
    destroy: typeof routes['jobs.destroy']
    storePhoto: typeof routes['jobs.store_photo']
    updatePhoto: typeof routes['jobs.update_photo']
    destroyPhoto: typeof routes['jobs.destroy_photo']
    replacePhoto: typeof routes['jobs.replace_photo']
    reorderPhotos: typeof routes['jobs.reorder_photos']
    destroyPhotos: typeof routes['jobs.destroy_photos']
  }
  estimates: {
    defaults: typeof routes['estimates.defaults']
    exportMany: typeof routes['estimates.export_many']
    invoiceBatch: typeof routes['estimates.invoice_batch']
    markSent: typeof routes['estimates.mark_sent']
    index: typeof routes['estimates.index']
    store: typeof routes['estimates.store']
    show: typeof routes['estimates.show']
    update: typeof routes['estimates.update']
    destroy: typeof routes['estimates.destroy']
    status: typeof routes['estimates.status']
    generateInvoice: typeof routes['estimates.generate_invoice']
    pdf: typeof routes['estimates.pdf']
    xlsx: typeof routes['estimates.xlsx']
    copy: typeof routes['estimates.copy']
    void: typeof routes['estimates.void']
  }
  documentSends: {
    setup: typeof routes['document_sends.setup']
    email: typeof routes['document_sends.email']
    whatsapp: typeof routes['document_sends.whatsapp']
    index: typeof routes['document_sends.index']
    revokeLink: typeof routes['document_sends.revoke_link']
  }
  contracts: {
    fromEstimate: typeof routes['contracts.from_estimate']
    clauseDefaults: typeof routes['contracts.clause_defaults']
    exportMany: typeof routes['contracts.export_many']
    index: typeof routes['contracts.index']
    store: typeof routes['contracts.store']
    show: typeof routes['contracts.show']
    update: typeof routes['contracts.update']
    destroy: typeof routes['contracts.destroy']
    status: typeof routes['contracts.status']
    void: typeof routes['contracts.void']
    copy: typeof routes['contracts.copy']
    convert: typeof routes['contracts.convert']
    pdf: typeof routes['contracts.pdf']
    sign: typeof routes['contracts.sign']
    unsign: typeof routes['contracts.unsign']
    storePhoto: typeof routes['contracts.store_photo']
    destroyPhoto: typeof routes['contracts.destroy_photo']
    updatePhoto: typeof routes['contracts.update_photo']
  }
  receipts: {
    exportMany: typeof routes['receipts.export_many']
    index: typeof routes['receipts.index']
    store: typeof routes['receipts.store']
    show: typeof routes['receipts.show']
    update: typeof routes['receipts.update']
    destroy: typeof routes['receipts.destroy']
    copy: typeof routes['receipts.copy']
    void: typeof routes['receipts.void']
    sign: typeof routes['receipts.sign']
    unsign: typeof routes['receipts.unsign']
    storePhoto: typeof routes['receipts.store_photo']
    destroyPhoto: typeof routes['receipts.destroy_photo']
    updatePhoto: typeof routes['receipts.update_photo']
    pdf: typeof routes['receipts.pdf']
  }
  estimateTemplate: {
    show: typeof routes['estimate_template.show']
    upload: typeof routes['estimate_template.upload']
    destroy: typeof routes['estimate_template.destroy']
    download: typeof routes['estimate_template.download']
  }
  invoices: {
    index: typeof routes['invoices.index']
    show: typeof routes['invoices.show']
    update: typeof routes['invoices.update']
    destroy: typeof routes['invoices.destroy']
    status: typeof routes['invoices.status']
    pdf: typeof routes['invoices.pdf']
  }
  contacts: {
    index: typeof routes['contacts.index']
    status: typeof routes['contacts.status']
  }
  portfolio: {
    categories: typeof routes['portfolio.categories']
    storeCategory: typeof routes['portfolio.store_category']
    reorder: typeof routes['portfolio.reorder']
    updateCategory: typeof routes['portfolio.update_category']
    destroyCategory: typeof routes['portfolio.destroy_category']
    photos: typeof routes['portfolio.photos']
    bulk: typeof routes['portfolio.bulk']
    storePhoto: typeof routes['portfolio.store_photo']
    updatePhoto: typeof routes['portfolio.update_photo']
  }
  ratings: {
    index: typeof routes['ratings.index']
    approve: typeof routes['ratings.approve']
    hide: typeof routes['ratings.hide']
    destroy: typeof routes['ratings.destroy']
  }
  translate: {
    translate: typeof routes['translate.translate']
  }
  devMails: {
    index: typeof routes['dev_mails.index']
    show: typeof routes['dev_mails.show']
  }
}
