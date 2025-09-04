
export const Icons = {
  logo: (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 2L2 7l10 5 10-5-10-5z" />
      <path d="M2 17l10 5 10-5" />
      <path d="M2 12l10 5 10-5" />
    </svg>
  ),
  google: (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M20.94 11.06A9.98 9.98 0 0 0 12.5 2C7.22 2 3 6.22 3 11.5s4.22 9.5 9.5 9.5c2.5 0 4.72-.94 6.44-2.5l-2.88-2.22a4.5 4.5 0 0 1-3.56 1.22c-2.44 0-4.44-2-4.44-4.44s2-4.44 4.44-4.44c1.33 0 2.5.56 3.33 1.44l-2.78 2.78h7.94v-7.94z" />
    </svg>
  )
};
