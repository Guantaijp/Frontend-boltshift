import "../../App.css"
import { StoreBrand, usePageTitle } from '../common/StoreBrand.tsx'
import { getStore } from '../../config/store'
import eye from '../../assets/eye.svg'
import eyeOff from '../../assets/eye-off.svg'
import  { useState } from 'react'
import {Checkbox} from "../../../@/components/ui/checkbox.tsx";
import { signUpAsyc } from "../../store/reducers/auth.reducer.ts";
import { useDispatch } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import SocialButtons from "./SocialButtons.tsx";
import { signupSchema} from "../../utils/validations.ts";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { apiErrorMessage } from "../../config/apiClient.ts";
import { toast } from "../common/toast.tsx";
import type { AppDispatch } from "../../store";

const FieldError = ({ message }: { message?: string }) =>
    message ? <p role="alert" className="text-sm text-[#D92D20]">{message}</p> : null;

function Signup() {

    usePageTitle("Sign Up");
    const [type, setType] = useState('password');
    const [icon, setIcon] = useState(eyeOff);
    const handleToggle = () => {
        if (type === 'password') {
            setIcon(eye);
            setType('text')
        } else {
            setIcon(eyeOff)
            setType('password')
        }
    }

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [acceptTerms, setAcceptTerms] = useState(false);
    const [termsError, setTermsError] = useState('');
    const dispatch = useDispatch<AppDispatch>();
    const navigate = useNavigate();

    const { handleSubmit, control, formState: { errors } } = useForm({
        resolver: yupResolver(signupSchema)
    });

   const onSubmit = async (data: {
       first_name: string; last_name: string; email: string; phone_number: string; password: string; username: string;
   }) => {
      if (!acceptTerms) {
          setTermsError('Please agree to the Terms and Conditions and Privacy Policy to continue.');
          return;
      }
      setLoading(true);
      setError('');
       try {
           // Creates the account and signs the shopper in.
           await dispatch(signUpAsyc({
               first_name: data.first_name,
               last_name: data.last_name,
               email: data.email,
               phone_number: data.phone_number,
               password: data.password,
               username: data.username,
               accept_terms: true,
           }));
           toast(`Welcome to ${getStore().storeName}, ${data.first_name}!`);
           navigate("/");
       } catch (err) {
           setError(apiErrorMessage(err));
       } finally {
           setLoading(false)
       }
   }

    return (

        <>
            <div className="flex w-full min-h-screen justify-between gap-6 py-6">
                <div className="w-1/2 signup sticky top-6 self-start h-[calc(100vh-3rem)] min-h-[560px] min-w-0 max-w-[720px] overflow-hidden flex flex-col rounded-3xl py-3 sm:hidden md:hidden xs:hidden 2xs:hidden">
                    <div className="flex mt-auto flex-col justify-center items-center p-6 wide:p-10 bg-gradient-to-b from-black/0 to-black/40 rounded-b-3xl">
                        <div className="flex flex-col justify-start items-start self-stretch flex-grow-0 flex-shrink-0 relative gap-6 p-6 wide:p-8 rounded-3xl bg-black/30 border-2 border-white/50 backdrop-blur-xl">
                            <p className="self-stretch text-2xl wide:text-3xl font-semibold text-left text-white">
                                “Exceptional tracking and communication makes planning around our busy schedules a breeze.”
                            </p>
                            <div className="flex flex-col justify-start items-start self-stretch flex-grow-0 flex-shrink-0 gap-3">
                                <div className="flex flex-wrap justify-between items-center self-stretch relative gap-x-4 gap-y-2">
                                    <p className="flex-1 min-w-0 text-3xl wide:text-4xl font-semibold text-left text-white">
                                        Marion &amp; Paul Mbingu
                                    </p>
                                    <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-1">
                                        <svg
                                            width={20}
                                            height={20}
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="flex-grow-0 flex-shrink-0 w-5 h-5 relative"
                                            preserveAspectRatio="none"
                                        >
                                            <g clip-path="url(#clip0_5342_15220)">
                                                <path
                                                    d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                    fill="#F2F4F7"
                                                />
                                                <g clip-path="url(#clip1_5342_15220)">
                                                    <path
                                                        d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                        fill="#FAC515"
                                                    />
                                                </g>
                                            </g>
                                           
                                        </svg>
                                        <svg
                                            width={20}
                                            height={20}
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="flex-grow-0 flex-shrink-0 w-5 h-5 relative"
                                            preserveAspectRatio="none"
                                        >
                                            <g clip-path="url(#clip0_5342_15224)">
                                                <path
                                                    d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                    fill="#F2F4F7"
                                                />
                                                <g clip-path="url(#clip1_5342_15224)">
                                                    <path
                                                        d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                        fill="#FAC515"
                                                    />
                                                </g>
                                            </g>
                                          
                                        </svg>
                                        <svg
                                            width={20}
                                            height={20}
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="flex-grow-0 flex-shrink-0 w-5 h-5 relative"
                                            preserveAspectRatio="none"
                                        >
                                            <g clip-path="url(#clip0_5342_15228)">
                                                <path
                                                    d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                    fill="#F2F4F7"
                                                />
                                                <g clip-path="url(#clip1_5342_15228)">
                                                    <path
                                                        d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                        fill="#FAC515"
                                                    />
                                                </g>
                                            </g>
                                            
                                        </svg>
                                        <svg
                                            width={20}
                                            height={20}
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="flex-grow-0 flex-shrink-0 w-5 h-5 relative"
                                            preserveAspectRatio="none"
                                        >
                                            <g clip-path="url(#clip0_5342_15232)">
                                                <path
                                                    d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                    fill="#F2F4F7"
                                                />
                                                <g clip-path="url(#clip1_5342_15232)">
                                                    <path
                                                        d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                        fill="#FAC515"
                                                    />
                                                </g>
                                            </g>
                                         
                                        </svg>
                                        <svg
                                            width={20}
                                            height={20}
                                            viewBox="0 0 20 20"
                                            fill="none"
                                            xmlns="http://www.w3.org/2000/svg"
                                            className="flex-grow-0 flex-shrink-0 w-5 h-5 relative"
                                            preserveAspectRatio="none"
                                        >
                                            <g clip-path="url(#clip0_5342_15236)">
                                                <path
                                                    d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                    fill="#F2F4F7"
                                                />
                                                <g clip-path="url(#clip1_5342_15236)">
                                                    <path
                                                        d="M9.53834 1.60996C9.70914 1.19932 10.2909 1.19932 10.4617 1.60996L12.5278 6.57744C12.5998 6.75056 12.7626 6.86885 12.9495 6.88383L18.3123 7.31376C18.7556 7.3493 18.9354 7.90256 18.5976 8.19189L14.5117 11.6919C14.3693 11.8139 14.3071 12.0053 14.3506 12.1876L15.5989 17.4208C15.7021 17.8534 15.2315 18.1954 14.8519 17.9635L10.2606 15.1592C10.1006 15.0615 9.89938 15.0615 9.73937 15.1592L5.14806 17.9635C4.76851 18.1954 4.29788 17.8534 4.40108 17.4208L5.64939 12.1876C5.69289 12.0053 5.6307 11.8139 5.48831 11.6919L1.40241 8.19189C1.06464 7.90256 1.24441 7.3493 1.68773 7.31376L7.05054 6.88383C7.23744 6.86885 7.40024 6.75056 7.47225 6.57744L9.53834 1.60996Z"
                                                        fill="#FAC515"
                                                    />
                                                </g>
                                            </g>
                                          
                                        </svg>
                                    </div>
                                </div>
                                <div className="flex flex-wrap justify-between items-end self-stretch gap-4">
                                    <div className="flex flex-col justify-start items-start flex-grow relative gap-1">
                                        <p className="self-stretch flex-grow-0 flex-shrink-0  text-lg font-semibold text-left text-white">
                                            Couples
                                        </p>
                                        <p className="self-stretch flex-grow-0 flex-shrink-0  text-base font-medium text-left text-white">
                                            Weekly Shoppers
                                        </p>
                                    </div>
                                    <div className="flex justify-start gap-4 wide:gap-8">
                                        <div className="flex justify-center items-center flex-grow-0 flex-shrink-0 w-14 h-14 relative gap-3 rounded-[28px] border border-white/50">
                                            <svg
                                                width={24}
                                                height={24}
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                xmlns="http://www.w3.org/2000/svg"
                                                className="flex-grow-0 flex-shrink-0 w-6 h-6 relative"
                                                preserveAspectRatio="xMidYMid meet"
                                            >
                                                <path
                                                    d="M19 12H5M5 12L12 19M5 12L12 5"
                                                    stroke="white"
                                                    stroke-width={2}
                                                    stroke-linecap="round"
                                                    stroke-linejoin="round"
                                                />
                                            </svg>
                                        </div>
                                        <div className="flex justify-center items-center flex-grow-0 flex-shrink-0 w-14 h-14 relative gap-3 rounded-[28px] border border-white/50">
                                            <svg
                                                width={24}
                                                height={24}
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                xmlns="http://www.w3.org/2000/svg"
                                                className="flex-grow-0 flex-shrink-0 w-6 h-6 relative"
                                                preserveAspectRatio="xMidYMid meet"
                                            >
                                                <path
                                                    d="M5 12H19M19 12L12 5M19 12L12 19"
                                                    stroke="white"
                                                    stroke-width={2}
                                                    stroke-linecap="round"
                                                    stroke-linejoin="round"
                                                />
                                            </svg>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
   
   </div>
  
                {/* second */}
                <div className="flex flex-col justify-center items-center self-stretch flex-1 min-w-0 sm:mx-4 xs:mx-4 2xl:mx-4 mx-auto">
                    <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 gap-16 px-8 mx-auto">
                        <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2 ">
                            <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2">
                                <StoreBrand size="lg" />
                                <div
                                    className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative px-[10.186338424682617px] py-[2.5465846061706543px] rounded-[12731.65px] bg-gray-50 border-[1.27px] border-[#eaecf0]"
                                >
                                    <p className="flex-grow-0 flex-shrink-0 text-xs font-medium text-center text-[#344054]">β1</p>
                                </div>
                            </div>
                        </div>
                        <form
                            onSubmit={handleSubmit(onSubmit)}
                            className="flex flex-col justify-start items-center w-full max-w-96 gap-8">
                            <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 relative gap-3">
                                <p className="self-stretch text-3xl font-semibold text-center text-[#101828]">
                                    Create an account
                                </p>
                                <p className="self-stretch text-base text-center text-[#475467]">
                                    Join other million shoppers in the country.
                                </p>
                            </div>
                            <div className="2xl:w-[386px] xl:w-[350px] lg:w-[250px] md:w-[350px] sm:w-[336px] xs:w-[326px] flex flex-col mx-auto items-center self-stretch flex-grow-0 flex-shrink-0 gap-6 rounded-xl">
                                <div className="flex flex-col justify-start items-start self-stretch flex-grow-0 flex-shrink-0 gap-5">
                                    {error && (
                                        <div role="alert" className="self-stretch rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">{error}</div>
                                    )}

                                    <div className="flex flex-col justify-start items-start self-stretch flex-grow-0 flex-shrink-0 gap-5">
                                        <div className="flex flex-col w-full justify-start items-start flex-grow relative gap-1.5">
                                            <label className="flex-grow-0  flex-shrink-0 text-xs font-medium text-left text-[#344054]">User Name</label>
                                            <Controller
                                                name="username"
                                                control={control}
                                                render={({ field }) => (
                                                    <input
                                                        {...field}
                                                        className="put appearance-none w-full  border border-[#d0d5dd] rounded-md py-2 px-3 text-black  focus:outline-none "
                                                        id="inputField"
                                                        type="text"
                                                        placeholder="Choose a username"
                                                        autoComplete="username"
                                                    />
                                                )}
                                            />
                                            <FieldError message={errors.username?.message} />

                                        </div>

                                        <div className="flex flex-col w-full justify-start items-start flex-grow relative gap-1.5">
                                            <label className="flex-grow-0  flex-shrink-0 text-xs font-medium text-left text-[#344054]">First Name</label>
                                            <Controller
                                                name="first_name"
                                                control={control}
                                                render={({ field }) => (
                                            <input
                                                {...field}
                                                className="put appearance-none w-full  border border-[#d0d5dd] rounded-md py-2 px-3 text-black  focus:outline-none "
                                                id="inputField"
                                                type="text"
                                                placeholder="Enter your First Name"
                                            />
                                            )}
                                            />
                                            <FieldError message={errors.first_name?.message} />

                                        </div>
                                        <div className="flex flex-col w-full justify-start items-start flex-grow relative gap-1.5">
                                            <label className="flex-grow-0  flex-shrink-0 text-xs font-medium text-left text-[#344054]">Last Name</label>
                                            <Controller
                                                name="last_name"
                                                control={control}
                                                render={({ field }) => (
                                            <input
                                                {...field}
                                                className="put appearance-none w-full  border border-[#d0d5dd] rounded-md py-2 px-3 text-black  focus:outline-none "
                                                id="inputField"
                                                type="text"
                                                placeholder="Enter your Last Name"
                                            />
                                            )}
                                                />
                                            <FieldError message={errors.last_name?.message} />

                                        </div>

                                        <div className="flex flex-col w-full justify-start items-start flex-grow relative gap-1.5">
                                            <label className="flex-grow-0  flex-shrink-0 text-xs font-medium text-left text-[#344054]">Email</label>
                                            <Controller
                                                name="email"
                                                control={control}
                                                render={({ field }) => (
                                            <input
                                                {...field}
                                                className="put appearance-none w-full  border border-[#d0d5dd] rounded-md py-2 px-3 text-black  focus:outline-none "
                                                id="inputField"
                                                type="email"
                                                placeholder="Enter your Email Address"
                                                autoComplete="email"
                                            />
                                            )}
                                                />
                                            <FieldError message={errors.email?.message} />
                                        </div>

                                        <div className="flex flex-col w-full justify-start items-start flex-grow relative gap-1.5">
                                            <label className="flex-grow-0  flex-shrink-0 text-xs font-medium text-left text-[#344054]">Phone Number</label>
                                            <Controller
                                                name="phone_number"
                                                control={control}
                                                render={({ field }) => (
                                               <input
                                                {...field}
                                                className="put appearance-none w-full  border border-[#d0d5dd] rounded-md py-2 px-3 text-black  focus:outline-none "
                                                id="inputField"
                                                type="text"
                                                placeholder="Enter your Phone Number"
                                                autoComplete="tel"
                                            />
                                            )}
                                                />
                                            <FieldError message={errors.phone_number?.message} />
                                        </div>

                                        <div className="flex flex-col w-full justify-start items-start flex-grow relative gap-1.5">
                                            <label className="flex-grow-0  flex-shrink-0 text-xs font-medium text-left text-[#344054]">Password</label>
                                            <div className="relative w-full">
                                                <Controller
                                                    name="password"
                                                    control={control}
                                                    render={({ field }) => (
                                                   <input
                                                    {...field}
                                                    className="put appearance-none w-full border border-[#d0d5dd] rounded-md py-2 px-3 text-black pr-8 focus:outline-none"
                                                    type={type}
                                                    placeholder="Password"
                                                    // value={password}
                                                    // onChange={(e) => setPassword(e.target.value)}
                                                />
                                                )}
                                                    />
                                                <span className="absolute top-1/2 transform -translate-y-1/2 right-2 cursor-pointer" onClick={handleToggle}>
                                                    <img src={icon} alt="icon" />
                                                </span>
                                            </div>
                                            <FieldError message={errors.password?.message} />
                                        </div>

                                    </div>

                                    <div>
                                    <div className="flex justify-start items-start flex-grow-0 flex-shrink-0 gap-2">
                                        <div className="flex justify-center items-center flex-grow-0 flex-shrink-0 relative pt-0.5">
                                            <Checkbox
                                                id="accept-terms"
                                                checked={acceptTerms}
                                                onCheckedChange={(v) => { setAcceptTerms(v === true); if (v === true) setTermsError(''); }}
                                                aria-invalid={!!termsError}
                                                aria-describedby={termsError ? 'accept-terms-error' : undefined}
                                                className={`border rounded-md data-[state=checked]:bg-brand-800 data-[state=checked]:border-brand-800 ${termsError ? 'border-[#D92D20]' : 'border-[#D0D5DD]'}`}
                                            />
                                        </div>
                                        <label htmlFor="accept-terms" className="text-sm font-medium text-left text-[#344054] cursor-pointer">
                                            I have read and agree with the{' '}
                                            {/* New tab, so the half-filled form isn't lost. */}
                                            <Link to="/terms" target="_blank" className="font-semibold text-brand-900 hover:text-brand-700 underline-offset-2 hover:underline">Terms and Conditions</Link>
                                            {' '}and{' '}
                                            <Link to="/privacy" target="_blank" className="font-semibold text-brand-900 hover:text-brand-700 underline-offset-2 hover:underline">Privacy Policy</Link>
                                        </label>
                                    </div>
                                    {termsError && <p id="accept-terms-error" role="alert" className="mt-1.5 text-sm text-[#D92D20]">{termsError}</p>}
                                    </div>
                                </div>



                                <div className="flex flex-col justify-start items-start self-stretch flex-grow-0 flex-shrink-0 gap-4">
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="flex justify-center items-center self-stretch flex-grow-0 flex-shrink-0 relative overflow-hidden gap-2 px-[18px] py-2.5 rounded-lg bg-brand-800 border border-brand-800 disabled:opacity-70"
                                        style={{ boxShadow: "0px 1px 2px 0 rgba(16,24,40,0.05)" }}
                                    >
                                        <p className="flex-grow-0 flex-shrink-0 text-base font-semibold text-left text-white">
                                            {loading ? 'Creating account…' : 'Get Started'}
                                        </p>
                                    </button>
                                    <div className="flex justify-start items-center self-stretch flex-grow-0 flex-shrink-0 relative gap-2">
                                        <div className="flex-grow h-px bg-[#eaecf0]" />
                                        <p className="flex-grow-0 flex-shrink-0 text-sm font-medium text-center text-[#475467]">
                                            Or Sign Up with
                                        </p>
                                        <div className="flex-grow h-px bg-[#eaecf0]" />
                                    </div>
                                    <SocialButtons mode="signup" />
                                </div>
                            </div>
                            <div className="flex justify-center items-start self-stretch flex-grow-0 flex-shrink-0 relative gap-1">
                                <p className="flex-grow-0 flex-shrink-0 text-sm text-left text-[#475467]">
                                    Already have an account?
                                </p>
                                <Link to="/login" className="text-sm font-semibold text-left text-brand-900 hover:text-brand-700 hover:underline underline-offset-2">
                                    Log in
                                </Link>
                            </div>
                        </form>
                    </div>
                </div>

            </div>
        </>
    )
}

export default Signup
