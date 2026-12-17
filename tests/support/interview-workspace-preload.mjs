// Business fixtures for the isolated interview E2E server. This does not create
// a session: every request still verifies its bearer token against the auth stub.
// Never imported by the application or the normal development/start commands.
globalThis.talentaiAccounts = new Map([['00000000-0000-4000-8000-000000000101', {
    user: {
        id: '00000000-0000-4000-8000-000000000101', email: 'recruiter@example.test',
        fullName: 'Minh An', role: 'recruiter', status: 'active',
        companyId: '00000000-0000-4000-8000-000000000100', companyVerificationStatus: 'verified',
    },
}]]);
