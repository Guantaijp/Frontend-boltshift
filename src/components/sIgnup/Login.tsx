import "../../App.css"
import SocialButtons from "./SocialButtons.tsx"
import * as Checkbox from '@radix-ui/react-checkbox';
import { CheckIcon } from '@radix-ui/react-icons';
import eye from '../../assets/eye.svg'
import eyeOff from '../../assets/eye-off.svg'
import { useState } from 'react'
import { StoreBrand, usePageTitle } from "../common/StoreBrand.tsx";
import avatar from "../../assets/sigup/Avatar.png"
import avatar1 from "../../assets/sigup/Avatar (1).png"
import avatar2 from "../../assets/sigup/Avatar (2).png"
import avatar3 from "../../assets/sigup/Avatar (3).png"
import avatar4 from "../../assets/sigup/Avatar (4).png"
import row from "../../assets/sigup/Row.svg"
import {Link, useLocation, useNavigate} from "react-router-dom";
import {useDispatch} from "react-redux";
import {signInSchema} from "../../utils/validations.ts";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {signInAsyc} from "../../store/reducers/auth.reducer.ts";
import { apiErrorMessage } from "../../config/apiClient.ts";
import { toast } from "../common/toast.tsx";
import type { AppDispatch } from "../../store";

const FieldError = ({ message }: { message?: string }) =>
    message ? <p role="alert" className="text-sm text-[#D92D20]">{message}</p> : null;
function Login() {

    usePageTitle("Sign In");
    // const [password, setPassword] = useState("");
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
    const [remember, setRemember] = useState(true);
    const navigate = useNavigate()
    const location = useLocation();
    const from = (location.state as { from?: string } | null)?.from || '/';
    const dispatch = useDispatch<AppDispatch>();

    const { handleSubmit, control, formState: { errors } } = useForm({
        resolver: yupResolver(signInSchema)
    });

    const onSubmit = async (data: { email: string; password: string }) => {
        setLoading(true);
        setError('');
        try {
            const res = await dispatch(signInAsyc({ identifier: data.email, password: data.password, remember }));
            toast(`Welcome back, ${res.user.first_name || res.user.username}!`);
            navigate(from, { replace: true });
        } catch (err) {
            setError(apiErrorMessage(err));
        } finally {
            setLoading(false)
        }
    }

  return (
 <>
            <div className="flex w-full min-h-screen justify-between gap-6 py-6">

                {/* first */}
                <div className="w-1/2 login sticky top-6 self-start h-[calc(100vh-3rem)] min-h-[560px] min-w-0 max-w-[720px] overflow-hidden rounded-3xl flex flex-col py-3 sm:hidden md:hidden xs:hidden 2xs:hidden">
                    <div className="mt-auto rounded-3xl justify-end items-center p-8 wide:p-16"
                        style={{
                            background: "linear-gradient(to bottom, rgba(0, 0, 0, 0) 0%, rgb(var(--brand-700)) 59.37%)"
                        }}
                    >
                        <div className=" flex flex-col justify-center items-start self-stretch flex-grow-0 flex-shrink-0 gap-12">
                            <div className="flex flex-col justify-start items-center self-stretch flex-grow-0 flex-shrink-0 relative gap-3">
                                <p className="self-stretch text-4xl wide:text-6xl font-semibold text-left text-white break-words">
                                    🌟 Embark on a Brand Odyssey in Our Exquisite Catalog! 🛍️
                                </p>
                                <p className="self-stretch flex-grow-0 flex-shrink-0  text-lg font-medium text-left text-white">
                                    Sign in or create a free account and get access to an unmatched online shopping
                                    experience. Get started in seconds, no bank card required.
                                </p>
                            </div>
                            <div className="flex flex-wrap justify-start items-center gap-4">
                                <div className="flex justify-start items-start flex-grow-0 flex-shrink-0 gap-2">
                                    <div className="flex justify-start items-start flex-grow-0 flex-shrink-0 space-x-[-12px]">
                                        {/* <div className="flex flex-col justify-center items-center flex-grow-0 flex-shrink-0 h-10 w-10 relative rounded-[200px] bg-[#dcd3cb] border-[1.5px] border-white">
                                            <div className="self-stretch flex-grow w-10 h-10 relative opacity-[0.08] overflow-hidden rounded-[200px] border-[0.75px] border-[#101828]" />
                                        </div> */}
                                        <img src={avatar} alt="" className="h-10 w-10 rounded-[200px] border-1 border-white" />

                                        <img src={avatar1} alt="" className="h-10 w-10 rounded-[200px] border-1 border-white" />

                                        <img src={avatar2} alt="" className="h-10 w-10 rounded-[200px] border-1 border-white" />
                                        <img src={avatar3} alt="" className="h-10 w-10 rounded-[200px] border-1 border-white" />
                                        <img src={avatar4} alt="" className="h-10 w-10 rounded-[200px] border-1 border-white" />
                                    </div>
                                </div>
                                <div className="flex flex-col justify-start items-start flex-grow-0 flex-shrink-0 relative gap-1">
                                    <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2">
                                       <img  src={row} alt="" />
                                    </div>
                                    <p className="flex-grow-0 flex-shrink-0 text-base font-medium text-left text-white">
                                        from Million+ shoppers
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                </div>


                {/* second */}


                <form  onSubmit={handleSubmit(onSubmit)} className="flex flex-col justify-center items-center self-stretch flex-1 min-w-0 mx-auto p-4 sm:p-0">
                    <div className="flex flex-col justify-center items-center gap-8 w-full max-w-md">
                        <div className="flex flex-col justify-start items-center self-stretch gap-6 w-full">
                            <div className="flex justify-start items-center flex-grow-0 flex-shrink-0 relative gap-2">
                                <StoreBrand size="lg" />
                            </div>
                            <div className="flex flex-col justify-start items-start self-stretch flex-grow-0 flex-shrink-0 relative gap-3">
                                <p className="self-stretch flex-grow-0 flex-shrink-0  text-3xl font-semibold text-center text-[#101828]">
                                    Welcome back
                                </p>
                                <p className="self-stretch flex-grow-0 flex-shrink-0 text-base text-center text-[#667085]">
                                    Please enter your details.
                                </p>
                            </div>
                        </div>
                        <div className="flex flex-col justify-start items-center self-stretch gap-6 rounded-xl w-full">
                            {error && (
                                <div role="alert" className="self-stretch rounded-lg border border-[#FECDCA] bg-[#FEF3F2] px-4 py-3 text-sm text-[#B42318]">{error}</div>
                            )}
                            <div className="flex flex-col justify-start items-start self-stretch flex-grow-0 flex-shrink-0 gap-5">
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
                                        placeholder="Enter your email address"
                                        autoComplete="username"
                                    />
                                        )}
                                    />
                                    <FieldError message={errors.email?.message} />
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
                                            name="password"
                                            placeholder="Password"
                                            // value={password}
                                            // onChange={(e) => setPassword(e.target.value)}
                                            autoComplete="current-password"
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
                            <div className="flex justify-start items-center self-stretch flex-grow-0 flex-shrink-0">
                                <div className="flex justify-start items-start flex-grow gap-2">
                                    <Checkbox.Root
                                        className="mr-1  flex h-[20px] w-[20px] border border-brand-700 items-center justify-center  bg-white   rounded-md hover:text-brand-700 outline-none "
                                        checked={remember}
                                        onCheckedChange={(v) => setRemember(v === true)}
                                        aria-label="Remember me for 30 days"
                                    >
                                        <Checkbox.Indicator className="">
                                            <CheckIcon />
                                        </Checkbox.Indicator>
                                    </Checkbox.Root>
                                    <div className="flex flex-col justify-start items-start flex-grow relative">
                                        <p className="flex-grow-0 flex-shrink-0 text-sm font-medium text-left text-[#344054]">
                                            Remember for 30 days
                                        </p>
                                    </div>
                                </div>
                                <div className="flex justify-center items-center self-stretch flex-grow-0 flex-shrink-0 relative overflow-hidden gap-2">
                                    <Link to="/forgot-password" className="flex-grow-0 flex-shrink-0 text-sm font-semibold text-left text-brand-900 hover:text-brand-700">
                                        Forgot password
                                    </Link>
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
                                        {loading ? 'Signing in…' : 'Sign in'}
                                    </p>
                                </button>
                                <SocialButtons next={from} mode="signin" />

                                <div className="flex justify-center items-center self-stretch flex-grow-0 flex-shrink-0 relative overflow-hidden gap-2">
                                    <p className="flex-grow-0 flex-shrink-0 text-sm font-semibold text-left text-[#475467]">
                                        Don't have an account?{" "}
                                        <Link to="/signup" className="text-brand-800 cursor-pointer">Sign up</Link>
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </form>
            </div>
        </>
  )
}

export default Login
