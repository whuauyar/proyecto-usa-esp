import type Company from '#models/company'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class CompanyTransformer extends BaseTransformer<Company> {
  toObject() {
    return this.pick(this.resource, [
      'id',
      'name',
      'slug',
      'legalName',
      'logoUrl',
      'primaryColor',
      'secondaryColor',
      'whatsappNumber',
      'email',
      'phone',
      'address',
      'licenseInfo',
      'insuranceInfo',
      'industry',
      'defaultLocale',
      'notificationEmail',
      'timezone',
      'registrationNumber',
      'autoApproveRatings',
      'isActive',
      'createdAt',
      'updatedAt',
    ])
  }
}
