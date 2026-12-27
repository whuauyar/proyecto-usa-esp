/*
|--------------------------------------------------------------------------
| Rutas de la API
|--------------------------------------------------------------------------
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import app from '@adonisjs/core/services/app'

const AuthController = () => import('#controllers/auth_controller')
const CompanyController = () => import('#controllers/company_controller')
const CompaniesController = () => import('#controllers/admin/companies_controller')
const CompanyMailController = () => import('#controllers/company_mail_controller')
const LogosController = () => import('#controllers/logos_controller')
const DocumentTextsController = () => import('#controllers/document_texts_controller')
const AdminDocumentTextsController = () =>
  import('#controllers/admin/company_document_texts_controller')
const CompanyUsersController = () => import('#controllers/admin/company_users_controller')
const SuperadminsController = () => import('#controllers/admin/superadmins_controller')
const AccountController = () => import('#controllers/account_controller')
const EmailDeliveryController = () => import('#controllers/admin/email_delivery_controller')
const DatabaseBackupsController = () => import('#controllers/admin/database_backups_controller')
const CustomersController = () => import('#controllers/customers_controller')
const JobsController = () => import('#controllers/jobs_controller')
const EstimatesController = () => import('#controllers/estimates_controller')
const EstimateTemplateController = () => import('#controllers/estimate_template_controller')
const InvoicesController = () => import('#controllers/invoices_controller')
const ContractsController = () => import('#controllers/contracts_controller')
const ReceiptsController = () => import('#controllers/receipts_controller')
const DocumentPhotosController = () => import('#controllers/document_photos_controller')
const SummaryController = () => import('#controllers/summary_controller')
const PublicController = () => import('#controllers/public_controller')
const DocumentSendsController = () => import('#controllers/document_sends_controller')
const ContactsController = () => import('#controllers/contacts_controller')
const HeroController = () => import('#controllers/hero_controller')
const PortfolioController = () => import('#controllers/portfolio_controller')
const RatingsController = () => import('#controllers/ratings_controller')
const TranslateController = () => import('#controllers/translate_controller')

router.get('/', () => ({ name: 'proyecto-usa-esp-api', status: 'ok' }))
router.get('/health', () => ({ status: 'ok' }))

// Logo público de una empresa (cabeceras seguras, ver LogosController)
router.get('/companies/:id/logo', [LogosController, 'show']).where('id', router.matchers.number())

// Foto de obra: URL firmada (caduca), sin token, para usarla en <img>
router
  .get('/job-photos/:id/file', [JobsController, 'photoFile'])
  .where('id', router.matchers.number())
  .as('job_photos.file')

// Foto Antes/Después de un contrato o recibo: URL firmada (caduca), sin token
router
  .get('/document-photos/:id/:size', [DocumentPhotosController, 'file'])
  .where('id', router.matchers.number())
  .as('document_photos.file')

// Página pública de cada empresa (sin login)
router
  .group(() => {
    router.get('companies/:slug', [PublicController, 'company'])
    router.get('companies/:slug/photos', [PublicController, 'photos'])
    router.post('companies/:slug/contact', [PublicController, 'contact'])
    router
      .post('companies/:slug/jobs/:jobId/ratings', [PublicController, 'rate'])
      .where('jobId', router.matchers.number())
    router.get('photos/:id', [PublicController, 'photoFile']).where('id', router.matchers.number())
    router.get('companies/:slug/hero/:slot', [HeroController, 'file'])
    // PDF de un presupuesto o invoice enviado por WhatsApp (enlace firmado, caduca, revocable)
    router.get('documents/:token', [DocumentSendsController, 'publicPdf'])
  })
  .prefix('/public')
  .as('public')

// Autenticación
router
  .group(() => {
    router.post('login', [AuthController, 'login'])
    router.post('forgot-password', [AuthController, 'forgotPassword'])
    router.post('reset-password', [AuthController, 'resetPassword'])
    router
      .group(() => {
        router.post('logout', [AuthController, 'logout'])
        router.get('me', [AuthController, 'me'])
      })
      .use(middleware.auth())
  })
  .prefix('/auth')

// Mi cuenta (cualquier usuario conectado)
router
  .group(() => {
    router.patch('profile', [AccountController, 'updateProfile'])
    router.patch('email', [AccountController, 'changeEmail'])
    router.patch('password', [AccountController, 'changePassword'])
    router.get('signature', [AccountController, 'showSignature'])
    router.put('signature', [AccountController, 'saveSignature'])
    router.delete('signature', [AccountController, 'deleteSignature'])
  })
  .prefix('/account')
  .use(middleware.auth())

// Superadmin: empresas y sus administradores
router
  .group(() => {
    router.resource('companies', CompaniesController).apiOnly()
    router.post('companies/:id/logo', [LogosController, 'store'])
    router.delete('companies/:id/logo', [LogosController, 'destroy'])
    router.get('companies/:id/hero', [HeroController, 'show']).where('id', router.matchers.number())
    router
      .get('companies/:id/hero/photos', [HeroController, 'photos'])
      .where('id', router.matchers.number())
    router
      .patch('companies/:id/hero', [HeroController, 'update'])
      .where('id', router.matchers.number())
    router
      .post('companies/:id/hero/:slot', [HeroController, 'upload'])
      .where('id', router.matchers.number())
    router
      .delete('companies/:id/hero/:slot', [HeroController, 'destroy'])
      .where('id', router.matchers.number())
    router
      .group(() => {
        router.get('/', [CompanyMailController, 'show'])
        router.put('/', [CompanyMailController, 'update'])
        router.delete('/', [CompanyMailController, 'destroy'])
        router.post('/test', [CompanyMailController, 'test'])
      })
      .prefix('companies/:id/mail')
      .as('company_mail')
      .where('id', router.matchers.number())
    router.get('companies/:id/document-texts', [AdminDocumentTextsController, 'index'])
    router.put('companies/:id/document-texts', [AdminDocumentTextsController, 'update'])
    router
      .resource('companies.users', CompanyUsersController)
      .apiOnly()
      .params({ companies: 'companyId' })
    router
      .post('companies/:companyId/users/:id/password', [CompanyUsersController, 'password'])
      .where('id', router.matchers.number())
    router
      .resource('superadmins', SuperadminsController)
      .only(['index', 'store', 'update', 'destroy'])
    router
      .post('superadmins/:id/password', [SuperadminsController, 'password'])
      .where('id', router.matchers.number())
    router.get('email-delivery', [EmailDeliveryController, 'show'])
    router.post('email-delivery/test', [EmailDeliveryController, 'test'])
    router.get('database', [DatabaseBackupsController, 'show'])
    router.get('database/backup', [DatabaseBackupsController, 'download'])
    router.get('database/safety-copies/:name', [DatabaseBackupsController, 'downloadSafetyCopy'])
    router.post('database/inspect', [DatabaseBackupsController, 'inspect'])
    router.post('database/restore', [DatabaseBackupsController, 'restore'])
  })
  .prefix('/admin')
  .as('admin')
  .use([middleware.auth(), middleware.role({ roles: ['superadmin'] })])

// Panel de empresa (company_admin), siempre filtrado por su company_id
router
  .group(() => {
    router.get('/', [CompanyController, 'show'])
    router.get('/document-texts', [DocumentTextsController, 'index'])
    router.put('/document-texts', [DocumentTextsController, 'update'])
    router.get('/summary', [SummaryController, 'show'])
    router.patch('/settings', [CompanyController, 'updateSettings'])
    router.get('/mail', [CompanyMailController, 'show'])
    router.put('/mail', [CompanyMailController, 'update'])
    router.delete('/mail', [CompanyMailController, 'destroy'])
    router.post('/mail/test', [CompanyMailController, 'test'])
    router.get('/hero', [HeroController, 'show'])
    router.get('/hero/photos', [HeroController, 'photos'])
    router.patch('/hero', [HeroController, 'update'])
    router.post('/hero/:slot', [HeroController, 'upload'])
    router.delete('/hero/:slot', [HeroController, 'destroy'])
  })
  .prefix('/company')
  .as('company')
  .use([middleware.auth(), middleware.role({ roles: ['company_admin'] }), middleware.tenant()])

// Negocio de la empresa (company_admin): clientes, obras, presupuestos, invoices
router
  .group(() => {
    router.resource('customers', CustomersController).apiOnly()

    router.resource('jobs', JobsController).apiOnly()
    router.post('jobs/:id/photos', [JobsController, 'storePhoto'])
    router.patch('jobs/:id/photos/:photoId', [JobsController, 'updatePhoto'])
    router.delete('jobs/:id/photos/:photoId', [JobsController, 'destroyPhoto'])
    router.post('jobs/:id/photos/:photoId/replace', [JobsController, 'replacePhoto'])
    router.post('jobs/:id/photos/reorder', [JobsController, 'reorderPhotos'])
    router.post('photos/delete', [JobsController, 'destroyPhotos'])

    router.get('estimates/defaults', [EstimatesController, 'defaults'])
    router.post('estimates/export', [EstimatesController, 'exportMany'])
    router.post('estimates/invoice-batch', [EstimatesController, 'invoiceBatch'])
    router.post('estimates/mark-sent', [EstimatesController, 'markSent'])

    // Enviar presupuestos e invoices por correo o WhatsApp, e historial
    router.post('document-sends/setup', [DocumentSendsController, 'setup'])
    router.post('document-sends/email', [DocumentSendsController, 'email'])
    router.post('document-sends/whatsapp', [DocumentSendsController, 'whatsapp'])
    router.get('document-sends', [DocumentSendsController, 'index'])
    router.post('document-links/:id/revoke', [DocumentSendsController, 'revokeLink'])
    router.resource('estimates', EstimatesController).apiOnly()
    router.post('estimates/:id/status', [EstimatesController, 'status'])
    router.post('estimates/:id/invoice', [EstimatesController, 'generateInvoice'])
    router.get('estimates/:id/pdf', [EstimatesController, 'pdf'])
    router.get('estimates/:id/xlsx', [EstimatesController, 'xlsx'])
    router.post('estimates/:id/copy', [EstimatesController, 'copy'])
    router.post('estimates/:id/void', [EstimatesController, 'void'])
    router.post('estimates/:id/contract', [ContractsController, 'fromEstimate'])

    // Pre-contratos y contratos
    router.get('contracts/clauses-defaults', [ContractsController, 'clauseDefaults'])
    router.post('contracts/export', [ContractsController, 'exportMany'])
    router.resource('contracts', ContractsController).apiOnly()
    router.post('contracts/:id/status', [ContractsController, 'status'])
    router.post('contracts/:id/void', [ContractsController, 'void'])
    router.post('contracts/:id/copy', [ContractsController, 'copy'])
    router.post('contracts/:id/convert', [ContractsController, 'convert'])
    router.get('contracts/:id/pdf', [ContractsController, 'pdf'])
    router.post('contracts/:id/signatures', [ContractsController, 'sign'])
    router.delete('contracts/:id/signatures/:role', [ContractsController, 'unsign'])
    router.post('contracts/:id/photos', [ContractsController, 'storePhoto'])
    router.delete('contracts/:id/photos/:photoId', [ContractsController, 'destroyPhoto'])
    router.patch('contracts/:id/photos/:photoId', [ContractsController, 'updatePhoto'])

    // Recibos de pago con fotos Antes/Después y firmas en pantalla
    router.post('receipts/export', [ReceiptsController, 'exportMany'])
    router.resource('receipts', ReceiptsController).apiOnly()
    router.post('receipts/:id/copy', [ReceiptsController, 'copy'])
    router.post('receipts/:id/void', [ReceiptsController, 'void'])
    router.post('receipts/:id/signatures', [ReceiptsController, 'sign'])
    router.delete('receipts/:id/signatures/:role', [ReceiptsController, 'unsign'])
    router.post('receipts/:id/photos', [ReceiptsController, 'storePhoto'])
    router.delete('receipts/:id/photos/:photoId', [ReceiptsController, 'destroyPhoto'])
    router.patch('receipts/:id/photos/:photoId', [ReceiptsController, 'updatePhoto'])
    router.get('receipts/:id/pdf', [ReceiptsController, 'pdf'])
    router.get('/templates/estimate', [EstimateTemplateController, 'show'])
    router.post('/templates/estimate', [EstimateTemplateController, 'upload'])
    router.delete('/templates/estimate', [EstimateTemplateController, 'destroy'])
    router.get('/templates/estimate/download', [EstimateTemplateController, 'download'])

    router.resource('invoices', InvoicesController).except(['store']).apiOnly()
    router.post('invoices/:id/status', [InvoicesController, 'status'])
    router.get('invoices/:id/pdf', [InvoicesController, 'pdf'])

    router.get('contacts', [ContactsController, 'index'])
    router.post('contacts/:id/status', [ContactsController, 'status'])

    router.get('portfolio/categories', [PortfolioController, 'categories'])
    router.post('portfolio/categories', [PortfolioController, 'storeCategory'])
    router.post('portfolio/categories/reorder', [PortfolioController, 'reorder'])
    router.patch('portfolio/categories/:id', [PortfolioController, 'updateCategory'])
    router.delete('portfolio/categories/:id', [PortfolioController, 'destroyCategory'])
    router.get('portfolio/photos', [PortfolioController, 'photos'])
    router.post('portfolio/photos/bulk', [PortfolioController, 'bulk'])
    router.post('portfolio/photos', [PortfolioController, 'storePhoto'])
    router
      .patch('portfolio/photos/:id', [PortfolioController, 'updatePhoto'])
      .where('id', router.matchers.number())

    // Moderación: no hay ruta para editar estrellas ni comentarios
    router.get('ratings', [RatingsController, 'index'])
    router.post('ratings/:id/approve', [RatingsController, 'approve'])
    router.post('ratings/:id/hide', [RatingsController, 'hide'])
    router.delete('ratings/:id', [RatingsController, 'destroy'])
  })
  .where('id', router.matchers.number())
  .use([middleware.auth(), middleware.role({ roles: ['company_admin'] }), middleware.tenant()])

// Traducir textos libres ES⇄EN (botón de los formularios de presupuestos y contratos)
router
  .post('/translate', [TranslateController, 'translate'])
  .use([middleware.auth(), middleware.role({ roles: ['company_admin', 'superadmin'] })])

/*
| Solo desarrollo: bandeja de correos generados (MAIL_MAILER=file → tmp/mails).
| No se registra en producción.
*/
if (!app.inProduction) {
  const DevMailsController = () => import('#controllers/dev_mails_controller')
  router.get('/dev/mails', [DevMailsController, 'index'])
  router.get('/dev/mails/:id', [DevMailsController, 'show'])
}
