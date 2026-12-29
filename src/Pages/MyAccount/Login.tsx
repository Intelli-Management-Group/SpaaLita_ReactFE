import { useState, type FC, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { userLogin } from '../../Services/UserServices';
import { useAppDispatch } from '../../store/hooks';
import { login } from '../../store/authSlice';
import './MyAccount.css';

const Login: FC = () => {
    const navigate = useNavigate();
    const dispatch = useAppDispatch();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        try {
            const response = await userLogin({ email, password });
            if (response?.success === true) {
                const { token, user } = response.data;
                dispatch(login({ user, token }));
                toast.success(response?.message || 'Logged in successfully!');
            } else {
                toast.error(response?.message || 'Login failed. Try again.');
            }
        } catch (err: any) {
            toast.error(err.response?.data?.message || 'Login failed. Try again.');
        }
    };

    return (
        <div className="my-account-page">
            <div className="container py-5">
                <div className="woocommerce">
                    <h2>Login</h2>
                    <form className="woocommerce-form woocommerce-form-login login w-50" onSubmit={handleLogin}>
                        <p className="form-row">
                            <label htmlFor="username">
                                Username or email&nbsp;<span className="required" aria-label="required">*</span>
                            </label>
                            <input
                                type="text"
                                className="input-text form-control"
                                id="username"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="username"
                                required
                            />
                        </p>
                        <p className="form-row">
                            <label htmlFor="password">
                                Password&nbsp;<span className="required" aria-label="required">*</span>
                            </label>
                            <input
                                type="password"
                                className="input-text form-control"
                                id="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                required
                            />
                        </p>
                        <p className="form-row">
                            <button type="submit" className="woocommerce-Button button">
                                Login
                            </button>
                        </p>
                        <p className="lost_password">
                            <span className="link-text" onClick={() => navigate('/my-account/lost-password')}>
                                Lost your password?
                            </span>
                        </p>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default Login;
