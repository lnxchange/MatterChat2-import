import type { Config } from "tailwindcss";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
			extend: {
				colors: {
					// Core system colors
					border: 'hsl(var(--border))',
					input: 'hsl(var(--input))',
					'input-border': 'hsl(var(--input-border))',
					ring: 'hsl(var(--ring))',
					background: 'hsl(var(--background))',
					foreground: 'hsl(var(--foreground))',
					
					// Pure white utility for forms and content
					white: '#ffffff',
					'pure-white': '#ffffff',
					
					// Brand colors
					pristine: 'hsl(var(--pristine))',
					parlour: 'hsl(var(--parlour))',
					deco: 'hsl(var(--deco))',
					gatsby: 'hsl(var(--gatsby))',
					champagne: 'hsl(var(--champagne))',
					
					// Semantic colors
					primary: {
						DEFAULT: 'hsl(var(--primary))',
						foreground: 'hsl(var(--primary-foreground))',
						light: 'hsl(var(--primary-light))',
						dark: 'hsl(var(--primary-dark))'
					},
					secondary: {
						DEFAULT: 'hsl(var(--secondary))',
						foreground: 'hsl(var(--secondary-foreground))'
					},
					destructive: {
						DEFAULT: 'hsl(var(--destructive))',
						foreground: 'hsl(var(--destructive-foreground))'
					},
					muted: {
						DEFAULT: 'hsl(var(--muted))',
						foreground: 'hsl(var(--muted-foreground))'
					},
					accent: {
						DEFAULT: 'hsl(var(--accent))',
						foreground: 'hsl(var(--accent-foreground))',
						light: 'hsl(var(--accent-light))',
						dark: 'hsl(var(--accent-dark))'
					},
					popover: {
						DEFAULT: 'hsl(var(--popover))',
						foreground: 'hsl(var(--popover-foreground))'
					},
					card: {
						DEFAULT: 'hsl(var(--card))',
						foreground: 'hsl(var(--card-foreground))'
					},
					// Document surface (explicit white page regardless of theme background)
					document: {
						DEFAULT: 'hsl(var(--document))',
						foreground: 'hsl(var(--document-foreground))'
					},
					
					// Additional semantic colors for enhanced UX
					success: 'hsl(var(--success))',
					warning: 'hsl(var(--warning))',
					info: 'hsl(var(--info))',
					
					sidebar: {
						DEFAULT: 'hsl(var(--sidebar-background))',
						foreground: 'hsl(var(--sidebar-foreground))',
						primary: 'hsl(var(--sidebar-primary))',
						'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
						accent: 'hsl(var(--sidebar-accent))',
						'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
						border: 'hsl(var(--sidebar-border))',
						ring: 'hsl(var(--sidebar-ring))'
					}
				},
				borderRadius: {
					lg: 'var(--radius)',
					md: 'calc(var(--radius) - 2px)',
					sm: 'calc(var(--radius) - 4px)'
				},
				keyframes: {
					// Accordion animations
					'accordion-down': {
						from: { height: '0', opacity: '0' },
						to: { height: 'var(--radix-accordion-content-height)', opacity: '1' }
					},
					'accordion-up': {
						from: { height: 'var(--radix-accordion-content-height)', opacity: '1' },
						to: { height: '0', opacity: '0' }
					},
					
					// Fade animations for smooth transitions
					'fade-in': {
						'0%': { opacity: '0', transform: 'translateY(10px)' },
						'100%': { opacity: '1', transform: 'translateY(0)' }
					},
					'fade-out': {
						'0%': { opacity: '1', transform: 'translateY(0)' },
						'100%': { opacity: '0', transform: 'translateY(10px)' }
					},
					
					// Scale animations for emphasis
					'scale-in': {
						'0%': { transform: 'scale(0.95)', opacity: '0' },
						'100%': { transform: 'scale(1)', opacity: '1' }
					},
					'scale-out': {
						from: { transform: 'scale(1)', opacity: '1' },
						to: { transform: 'scale(0.95)', opacity: '0' }
					},
					
					// Slide animations for enhanced UX
					'slide-in-right': {
						'0%': { transform: 'translateX(100%)' },
						'100%': { transform: 'translateX(0)' }
					},
					'slide-out-right': {
						'0%': { transform: 'translateX(0)' },
						'100%': { transform: 'translateX(100%)' }
					},
					
					// Brand-specific glow animation using Gatsby gold
					'gatsby-glow': {
						'0%, 100%': { boxShadow: '0 0 20px hsl(var(--gatsby) / 0.3)' },
						'50%': { boxShadow: '0 0 40px hsl(var(--gatsby) / 0.6)' }
					}
				},
				animation: {
					// Basic animations
					'accordion-down': 'accordion-down 0.2s ease-out',
					'accordion-up': 'accordion-up 0.2s ease-out',
					'fade-in': 'fade-in 0.3s ease-out',
					'fade-out': 'fade-out 0.3s ease-out',
					'scale-in': 'scale-in 0.2s ease-out',
					'scale-out': 'scale-out 0.2s ease-out',
					'slide-in-right': 'slide-in-right 0.3s ease-out',
					'slide-out-right': 'slide-out-right 0.3s ease-out',
					
					// Brand animations
					'gatsby-glow': 'gatsby-glow 2s ease-in-out infinite',
					
					// Combined animations for premium feel
					'enter': 'fade-in 0.3s ease-out, scale-in 0.2s ease-out',
					'exit': 'fade-out 0.3s ease-out, scale-out 0.2s ease-out'
				}
			}
		},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			keyframes: {
				// Accordion animations
				'accordion-down': {
					from: { height: '0', opacity: '0' },
					to: { height: 'var(--radix-accordion-content-height)', opacity: '1' }
				},
				'accordion-up': {
					from: { height: 'var(--radix-accordion-content-height)', opacity: '1' },
					to: { height: '0', opacity: '0' }
				},
				
				// Fade animations for smooth transitions
				'fade-in': {
					'0%': { opacity: '0', transform: 'translateY(10px)' },
					'100%': { opacity: '1', transform: 'translateY(0)' }
				},
				'fade-out': {
					'0%': { opacity: '1', transform: 'translateY(0)' },
					'100%': { opacity: '0', transform: 'translateY(10px)' }
				},
				
				// Scale animations for emphasis
				'scale-in': {
					'0%': { transform: 'scale(0.95)', opacity: '0' },
					'100%': { transform: 'scale(1)', opacity: '1' }
				},
				'scale-out': {
					from: { transform: 'scale(1)', opacity: '1' },
					to: { transform: 'scale(0.95)', opacity: '0' }
				},
				
				// Slide animations for enhanced UX
				'slide-in-right': {
					'0%': { transform: 'translateX(100%)' },
					'100%': { transform: 'translateX(0)' }
				},
				'slide-out-right': {
					'0%': { transform: 'translateX(0)' },
					'100%': { transform: 'translateX(100%)' }
				},
				
				// Brand-specific glow animation using Gatsby gold
				'gatsby-glow': {
					'0%, 100%': { boxShadow: '0 0 20px hsl(var(--gatsby) / 0.3)' },
					'50%': { boxShadow: '0 0 40px hsl(var(--gatsby) / 0.6)' }
				}
			},
			animation: {
				// Basic animations
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'fade-in': 'fade-in 0.3s ease-out',
				'fade-out': 'fade-out 0.3s ease-out',
				'scale-in': 'scale-in 0.2s ease-out',
				'scale-out': 'scale-out 0.2s ease-out',
				'slide-in-right': 'slide-in-right 0.3s ease-out',
				'slide-out-right': 'slide-out-right 0.3s ease-out',
				
				// Brand animations
				'gatsby-glow': 'gatsby-glow 2s ease-in-out infinite',
				
				// Combined animations for premium feel
				'enter': 'fade-in 0.3s ease-out, scale-in 0.2s ease-out',
				'exit': 'fade-out 0.3s ease-out, scale-out 0.2s ease-out'
			}
		}
	},
	plugins: [require("tailwindcss-animate")],
} satisfies Config;
