import type User from '#models/user'
import { BaseTransformer } from '@adonisjs/core/transformers'

export default class UserTransformer extends BaseTransformer<User> {
  toObject() {
    return this.pick(this.resource, [
      'id',
      'companyId',
      'fullName',
      'email',
      'role',
      'locale',
      'isActive',
      'mustChangePassword',
      'initials',
      'hasSignature',
      'createdAt',
      'updatedAt',
    ])
  }
}
