import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BcryptPasswordHasher } from '../shared/password/bcrypt-password-hasher.js';
import { PasswordHasher } from '../shared/password/password-hasher.js';
import { UsersController } from './controller/users.controller.js';
import { TypeOrmUserRepository } from './repository/typeorm-user.repository.js';
import { UserEntity } from './repository/user.entity.js';
import { UserRepository } from './repository/user.repository.js';
import { UsersService } from './service/users.service.js';
import { UsersServiceImpl } from './service/users.service.impl.js';

@Module({
  imports: [TypeOrmModule.forFeature([UserEntity])],
  controllers: [UsersController],
  providers: [
    TypeOrmUserRepository,
    { provide: UserRepository, useExisting: TypeOrmUserRepository },
    BcryptPasswordHasher,
    { provide: PasswordHasher, useExisting: BcryptPasswordHasher },
    UsersServiceImpl,
    { provide: UsersService, useExisting: UsersServiceImpl },
  ],
  exports: [UserRepository, PasswordHasher, UsersService],
})
export class UsersModule {}
