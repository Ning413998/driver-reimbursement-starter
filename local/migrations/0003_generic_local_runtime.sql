alter table local_reimbursement_users rename to local_users;
alter table local_reimbursement_sessions rename to local_sessions;
alter table local_receipt_attachments rename to local_attachments;

alter table local_users rename constraint local_reimbursement_users_pkey to local_users_pkey;
alter table local_users rename constraint local_reimbursement_users_subject_check to local_users_subject_check;
alter table local_users rename constraint local_reimbursement_users_username_key to local_users_username_key;

alter table local_users drop constraint local_reimbursement_users_role_check;
update local_users set role = case role when 'finance' then 'admin' else 'user' end;
alter table local_users add constraint local_users_role_check check (role in ('user', 'admin'));

alter table local_sessions rename constraint local_reimbursement_sessions_pkey to local_sessions_pkey;
alter table local_sessions rename constraint local_reimbursement_sessions_subject_fkey to local_sessions_subject_fkey;
alter index local_reimbursement_sessions_expires_at rename to local_sessions_expires_at;

alter table local_attachments rename constraint local_receipt_attachments_pkey to local_attachments_pkey;
alter table local_attachments rename constraint local_receipt_attachments_owner_subject_fkey to local_attachments_owner_subject_fkey;
alter table local_attachments rename constraint local_receipt_attachments_filename_check to local_attachments_filename_check;
alter table local_attachments rename constraint local_receipt_attachments_content_type_check to local_attachments_content_type_check;
alter table local_attachments rename constraint local_receipt_attachments_size_check to local_attachments_size_check;
