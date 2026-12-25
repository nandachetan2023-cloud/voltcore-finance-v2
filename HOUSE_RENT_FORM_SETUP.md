# Room Rent details in Site Petty Cash

Choosing the expense head **Room Rent** in Site Petty Cash › New Entry shows a Room Rent Details
section. Payment mode is the entry's own field; the other 14 fields are stored in `HouseRentEntry`,
one row per cash entry. All of them are optional.

- The details are saved in the same write as the cash entry, so both are saved or neither is.
- Moving an entry to another expense head, or deleting it, removes its room details.
- Amounts must be numbers of zero or more; the server rejects anything else.

## Setting up a database

Each company's login uses the database in `Tenant.dbUrl`, not `DATABASE_URL` in `.env`, so a plain
`prisma db push` can update the wrong one. Update every company database with:

```bash
node scripts/push-schema-all-tenants.mjs --dry-run   # list the databases
node scripts/push-schema-all-tenants.mjs             # add the missing table
npx prisma generate                                  # stop the dev server first on Windows
```

The table must exist before the new code runs: without it both petty cash screens fail to load.

Do not use `prisma migrate reset`: it deletes all data.
