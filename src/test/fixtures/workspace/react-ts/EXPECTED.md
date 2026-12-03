# React TypeScript Fixture — Expected Results

Hand-authored expectations for the React provider tests.

```json
{
  "form": {
    "file": "react-ts/src/CustomerForm.tsx",
    "owner": "CustomerForm",
    "name": "handleSubmit",
    "language": "typescriptreact",
    "directCalls": ["createCustomer"]
  },
  "hook": {
    "file": "react-ts/src/useCreateCustomer.ts",
    "owner": "useCreateCustomer",
    "name": "useCreateCustomer",
    "directCalls": ["CustomerService"]
  },
  "service": {
    "file": "react-ts/src/CustomerService.ts",
    "owner": "CustomerService",
    "name": "create",
    "directCalls": ["validateCustomer", "post"]
  },
  "http": {
    "file": "react-ts/src/HttpClient.ts",
    "owner": "HttpClient",
    "name": "post"
  },
  "limitations": [
    "A function returned by a hook is not evidence that the hook executes inside the event handler.",
    "JSX rendering is not a direct function call.",
    "Arrow functions assigned to variables may be exposed as variable symbols rather than callable roots in some provider versions."
  ]
}
```
