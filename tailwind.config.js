/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html', './src/**/*.{js,ts,jsx,tsx}',
    "./node_modules/react-tailwindcss-datepicker/dist/index.esm.js",
  ],

  theme: {

    extend: {
      colors: {
        brand: {
          50: 'rgb(var(--brand-50) / <alpha-value>)',
          100: 'rgb(var(--brand-100) / <alpha-value>)',
          200: 'rgb(var(--brand-200) / <alpha-value>)',
          300: 'rgb(var(--brand-300) / <alpha-value>)',
          400: 'rgb(var(--brand-400) / <alpha-value>)',
          500: 'rgb(var(--brand-500) / <alpha-value>)',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
          800: 'rgb(var(--brand-800) / <alpha-value>)',
          900: 'rgb(var(--brand-900) / <alpha-value>)',
          950: 'rgb(var(--brand-950) / <alpha-value>)',
        },
        accent: {
          50: 'rgb(var(--accent-50) / <alpha-value>)',
          100: 'rgb(var(--accent-100) / <alpha-value>)',
          200: 'rgb(var(--accent-200) / <alpha-value>)',
          300: 'rgb(var(--accent-300) / <alpha-value>)',
          400: 'rgb(var(--accent-400) / <alpha-value>)',
          500: 'rgb(var(--accent-500) / <alpha-value>)',
          600: 'rgb(var(--accent-600) / <alpha-value>)',
          700: 'rgb(var(--accent-700) / <alpha-value>)',
          800: 'rgb(var(--accent-800) / <alpha-value>)',
          900: 'rgb(var(--accent-900) / <alpha-value>)',
          950: 'rgb(var(--accent-950) / <alpha-value>)',
        },
      },
      fontFamily: {
        inter: ['Inter' , 'sans-serif'],
      },
      screens: {
        '2xs': [{ max: '319px' }, '2xs'],
        'xs': [{ min: '320px', max: '480px' }, 'xs'], // 'xs' screens have a width range from 320px to 374px
        'sm': [{ min: '481px', max: '768px' }, 'sm'],
        'md': [{ min: '769px', max: '1024px' }, 'md'], // 'md' screens have a width range from 640px to 767px
        'lg': [{ min: '1025px', max: '1200px' }, 'lg'], // 'lg' screens have a width range from 768px to 1023px
        'xl': [{ min: '1201px', max: '1279px' }, 'xl'], // 'xl' screens have a width range from 1024px to 1279px
        '2xl': [{ min: '1280px' }, '2xl'], // '2xl' screens have a minimum width of 1280px
        // min-width-only screens (the ranges above disable Tailwind's min-[...] variants)
        'tab': { min: '769px' },
        'lap': { min: '900px' },
        'desk': { min: '1025px' },
        'wide': { min: '1200px' },
      },
    },
  },
  plugins: [],
};